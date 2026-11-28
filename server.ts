import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL = 'gemini-4-hydrogen';
const BOOTSTRAPPED_OWNER_EMAIL = 'sravankumarj701@gmail.com';

let firebaseProjectId = '';
let firestoreDatabaseId = '(default)';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    firebaseProjectId = rawCfg.projectId || '';
    firestoreDatabaseId = rawCfg.firestoreDatabaseId || '(default)';
  }
} catch {
  firebaseProjectId = '';
}

// Cache Google public x509 certificates for Firebase ID token verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedUserClaims {
  uid: string;
  email?: string;
  emailVerified: boolean;
  provider: string;
  exp: number;
}

async function verifyFirebaseJwt(token: string): Promise<VerifiedUserClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: { sign_in_provider?: string };
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token signature algorithm.');
  }
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unrecognized token key identifier.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Invalid token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Session expired. Please sign in again.');
  }
  if (!payload.sub) {
    throw new Error('Missing user subject in token.');
  }
  if (firebaseProjectId) {
    if (payload.aud !== firebaseProjectId) {
      throw new Error('Token audience mismatch.');
    }
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
      throw new Error('Token issuer mismatch.');
    }
  }

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: Boolean(payload.email_verified),
    provider: payload.firebase?.sign_in_provider || 'password',
    exp: payload.exp,
  };
}

// In-memory rate limiter (60 req / min per IP)
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 60) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }
  entry.count += 1;
  next();
}

function sanitizeInputValue(val: unknown, keyName?: string): unknown {
  if (keyName === 'fileData') return val;
  if (typeof val === 'string') {
    return val.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, '').replace(/[<>]/g, '').trim();
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeInputValue(item));
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = sanitizeInputValue(v, k);
    }
    return out;
  }
  return val;
}

function sanitizeBodyMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeInputValue(req.body);
  }
  next();
}

function csrfCheckMiddleware(req: Request, res: Response, next: NextFunction) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const xRequested = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const originMatches =
      typeof origin === 'string' &&
      typeof host === 'string' &&
      origin.includes(host.split(':')[0]);
    if (xRequested !== 'PulseCare' && !originMatches) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }
  next();
}

async function requireFirebaseAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const claims = await verifyFirebaseJwt(token);
    (req as Request & { authUser?: VerifiedUserClaims }).authUser = claims;
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unauthorized';
    res.status(401).json({ error: msg });
  }
}

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAIError(res: Response, err: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, err);
  const message = err instanceof Error ? err.message : fallbackMessage;
  const status =
    message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')
      ? 403
      : message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : 500;
  res.status(status).json({ error: message });
}

function parseJsonSafe<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text.trim()) as T;
  } catch {
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      return fallback;
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);

  // Global Security Headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
    next();
  });

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  app.use('/api', rateLimitMiddleware);
  app.use('/api', sanitizeBodyMiddleware);
  app.use('/api', csrfCheckMiddleware);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/auth/session', requireFirebaseAuth, (req: Request, res: Response) => {
    const authUser = (req as Request & { authUser?: VerifiedUserClaims }).authUser;
    res.json({
      authenticated: true,
      user: authUser,
      expiresAt: authUser ? new Date(authUser.exp * 1000).toISOString() : null,
    });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN SECURITY: 2FA (OTP), SIGNED JWT, RBAC, AES-256-GCM & RATE LIMITING
  // =========================================================================
  type AdminRole = 'Super Admin' | 'Admin' | 'Moderator';

  interface AdminJwtPayload {
    uid: string;
    email: string;
    role: AdminRole;
    jti: string;
    iat: number;
    exp: number;
  }

  interface OtpChallenge {
    challengeId: string;
    uid: string;
    email: string;
    role: AdminRole;
    otpHash: string;
    expiresAt: number;
    attemptsLeft: number;
  }

  interface ServerAuditRecord {
    id: string;
    adminId: string;
    adminEmail: string;
    adminRole: AdminRole | 'Unknown';
    action: string;
    targetUserId?: string;
    details: string;
    encryptedPayload?: string;
    createdAt: string;
  }

  interface LiveSessionRecord {
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    provider: string;
    loginTime: number;
    logoutTime?: number;
    lastActivity: number;
    device: 'Web' | 'Mobile' | 'Tablet';
    browser: string;
    operatingSystem: string;
    maskedIp: string;
    encryptedIp: string;
    country: string;
    city: string;
    sessionStatus: 'Online' | 'Idle' | 'TimedOut' | 'Ended';
  }

  const ADMIN_JWT_SECRET =
    process.env.ADMIN_JWT_SECRET || crypto.randomBytes(32).toString('hex');
  const ADMIN_ENC_KEY = crypto
    .createHash('sha256')
    .update(process.env.ADMIN_ENCRYPTION_KEY || ADMIN_JWT_SECRET)
    .digest();

  const otpChallenges = new Map<string, OtpChallenge>();
  const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();
  const revokedAdminJtis = new Set<string>();
  const serverAuditLogs: ServerAuditRecord[] = [];
  const liveSessions = new Map<string, LiveSessionRecord>();
  const userSockets = new Map<string, Set<WebSocket>>();
  const adminSockets = new Set<WebSocket>();

  function encryptSensitive(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', ADMIN_ENC_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
  }

  function hashOtp(challengeId: string, otp: string): string {
    return crypto.createHmac('sha256', ADMIN_JWT_SECRET).update(`${challengeId}:${otp}`).digest('hex');
  }

  function signAdminJwt(payload: Omit<AdminJwtPayload, 'iat' | 'exp'>): { token: string; exp: number } {
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + 4 * 3600; // 4-hour Admin session
    const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const bodyB64 = Buffer.from(JSON.stringify({ ...payload, iat, exp })).toString('base64url');
    const sig = crypto
      .createHmac('sha256', ADMIN_JWT_SECRET)
      .update(`${headerB64}.${bodyB64}`)
      .digest('base64url');
    return { token: `${headerB64}.${bodyB64}.${sig}`, exp };
  }

  function verifyAdminJwt(token: string): AdminJwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Invalid Admin JWT structure.');
    const [headerB64, bodyB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', ADMIN_JWT_SECRET)
      .update(`${headerB64}.${bodyB64}`)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      throw new Error('Invalid Admin JWT signature.');
    }
    const payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as AdminJwtPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= now) {
      throw new Error('Admin session expired. Please re-authenticate.');
    }
    if (revokedAdminJtis.has(payload.jti)) {
      throw new Error('Admin session has been revoked.');
    }
    return payload;
  }

  function recordServerAudit(entry: Omit<ServerAuditRecord, 'id' | 'createdAt'>) {
    const fullEntry: ServerAuditRecord = {
      ...entry,
      id: `audit_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    serverAuditLogs.unshift(fullEntry);
    if (serverAuditLogs.length > 250) serverAuditLogs.length = 250;
  }

  function parseUserAgent(ua: string): {
    device: 'Web' | 'Mobile' | 'Tablet';
    browser: string;
    operatingSystem: string;
  } {
    const lower = ua.toLowerCase();
    const device: 'Web' | 'Mobile' | 'Tablet' =
      /ipad|tablet/.test(lower)
        ? 'Tablet'
        : /mobi|android|iphone/.test(lower)
        ? 'Mobile'
        : 'Web';

    let browser = 'Unknown';
    if (lower.includes('edg/')) browser = 'Edge';
    else if (lower.includes('opr/') || lower.includes('opera')) browser = 'Opera';
    else if (lower.includes('chrome/') && !lower.includes('edg/')) browser = 'Chrome';
    else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';
    else if (lower.includes('firefox/')) browser = 'Firefox';

    let operatingSystem = 'Unknown';
    if (lower.includes('windows')) operatingSystem = 'Windows';
    else if (lower.includes('iphone') || lower.includes('ipad')) operatingSystem = 'iOS';
    else if (lower.includes('mac os')) operatingSystem = 'macOS';
    else if (lower.includes('android')) operatingSystem = 'Android';
    else if (lower.includes('linux')) operatingSystem = 'Linux';

    return { device, browser, operatingSystem };
  }

  function maskIpAddress(ip: string): string {
    const clean = ip.replace(/^::ffff:/, '');
    if (clean.includes('.')) {
      const octets = clean.split('.');
      if (octets.length === 4) return `${octets[0]}.${octets[1]}.*.*`;
    }
    if (clean.includes(':')) {
      const segs = clean.split(':');
      return `${segs.slice(0, 2).join(':')}:*:*:*`;
    }
    return 'Masked';
  }

  async function resolveAuthoritativeAdminRole(
    claims: VerifiedUserClaims,
    rawFirebaseToken: string
  ): Promise<AdminRole | null> {
    if (
      claims.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL &&
      claims.emailVerified
    ) {
      return 'Super Admin';
    }
    if (!firebaseProjectId) return null;
    try {
      const dbSegment = encodeURIComponent(firestoreDatabaseId);
      const url = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/${dbSegment}/documents/admins/${encodeURIComponent(claims.uid)}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${rawFirebaseToken}` },
      });
      if (!resp.ok) return null;
      const docJson = (await resp.json()) as {
        fields?: {
          active?: { booleanValue?: boolean };
          role?: { stringValue?: string };
        };
      };
      const isActive = docJson.fields?.active?.booleanValue === true;
      const roleVal = docJson.fields?.role?.stringValue;
      if (isActive && (roleVal === 'Super Admin' || roleVal === 'Admin' || roleVal === 'Moderator')) {
        return roleVal;
      }
      return null;
    } catch {
      return null;
    }
  }

  function checkAdminLoginRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const bucket = adminLoginAttempts.get(key);
    if (!bucket || now > bucket.resetAt) {
      adminLoginAttempts.set(key, { count: 1, resetAt: now + 15 * 60_000 });
      return { allowed: true };
    }
    if (bucket.count >= 5) {
      return { allowed: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
    }
    bucket.count += 1;
    return { allowed: true };
  }

  function requireAdminJwt(allowedRoles?: AdminRole[]) {
    return (req: Request, res: Response, next: NextFunction) => {
      try {
        const adminHeader = String(req.headers['x-admin-token'] || '');
        if (!adminHeader.startsWith('Bearer ')) {
          res.status(401).json({ error: 'Admin 2FA JWT required.' });
          return;
        }
        const token = adminHeader.slice(7).trim();
        const adminPayload = verifyAdminJwt(token);
        const authUser = (req as Request & { authUser?: VerifiedUserClaims }).authUser;
        if (!authUser || authUser.uid !== adminPayload.uid) {
          res.status(403).json({ error: 'Admin token identity mismatch.' });
          return;
        }
        if (allowedRoles && !allowedRoles.includes(adminPayload.role)) {
          res.status(403).json({ error: `Insufficient privileges. Required role: ${allowedRoles.join(' or ')}.` });
          return;
        }
        (req as Request & { adminUser?: AdminJwtPayload }).adminUser = adminPayload;
        next();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid Admin token';
        res.status(401).json({ error: msg });
      }
    };
  }

  function buildPresenceSnapshot() {
    const sessionsList = Array.from(liveSessions.values()).map((s) => ({
      id: s.id,
      userId: s.userId,
      userName: s.userName,
      userEmail: s.userEmail,
      provider: s.provider,
      loginTime: new Date(s.loginTime).toISOString(),
      logoutTime: s.logoutTime ? new Date(s.logoutTime).toISOString() : undefined,
      lastActivity: new Date(s.lastActivity).toISOString(),
      device: s.device,
      browser: s.browser,
      operatingSystem: s.operatingSystem,
      ipAddress: s.maskedIp,
      country: s.country,
      city: s.city,
      sessionStatus: s.sessionStatus,
      durationSeconds: Math.max(
        0,
        Math.floor(((s.logoutTime || Date.now()) - s.loginTime) / 1000)
      ),
    }));

    const onlineCount = sessionsList.filter((s) => s.sessionStatus === 'Online').length;
    const idleCount = sessionsList.filter((s) => s.sessionStatus === 'Idle').length;

    return {
      type: 'presence_snapshot',
      onlineCount,
      idleCount,
      totalTrackedSessions: sessionsList.length,
      sessions: sessionsList.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity)),
      serverTime: new Date().toISOString(),
    };
  }

  function broadcastPresenceToAdmins() {
    if (adminSockets.size === 0) return;
    const payload = JSON.stringify(buildPresenceSnapshot());
    for (const sock of adminSockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(payload);
      }
    }
  }

  // Step 1: Initiate Admin 2FA OTP Challenge
  app.post('/api/admin/auth/initiate', requireFirebaseAuth, async (req: Request, res: Response) => {
    const claims = (req as Request & { authUser: VerifiedUserClaims }).authUser;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rl = checkAdminLoginRateLimit(`${ip}:${claims.email || claims.uid}`);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many admin login attempts. Try again in ${rl.retryAfterSec}s.`,
      });
      return;
    }

    const rawToken = String(req.headers.authorization || '').slice(7).trim();
    const role = await resolveAuthoritativeAdminRole(claims, rawToken);
    if (!role) {
      recordServerAudit({
        adminId: claims.uid,
        adminEmail: claims.email || 'unknown',
        adminRole: 'Unknown',
        action: 'ADMIN_LOGIN_DENIED',
        details: 'Unauthorized account attempted Admin portal login.',
        encryptedPayload: encryptSensitive(`ip=${ip};uid=${claims.uid}`),
      });
      res.status(403).json({
        error: 'Access denied. Verified Super Admin, Admin, or Moderator privileges are required.',
      });
      return;
    }

    const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    const otp = String(crypto.randomInt(100000, 1000000));
    otpChallenges.set(challengeId, {
      challengeId,
      uid: claims.uid,
      email: claims.email || BOOTSTRAPPED_OWNER_EMAIL,
      role,
      otpHash: hashOtp(challengeId, otp),
      expiresAt: Date.now() + 5 * 60_000,
      attemptsLeft: 5,
    });

    const emailStr = claims.email || BOOTSTRAPPED_OWNER_EMAIL;
    const [localPart, domainPart = ''] = emailStr.split('@');
    const maskedEmail =
      localPart.length > 2
        ? `${localPart.slice(0, 2)}***@${domainPart}`
        : `***@${domainPart}`;

    let deliveryMode: 'email' | 'secure-preview' = 'secure-preview';
    if (process.env.RESEND_API_KEY) {
      try {
        const emailResp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.ADMIN_FROM_EMAIL || 'PulseCare Security <security@pulsecare.app>',
            to: [emailStr],
            subject: 'PulseCare Admin 2FA Verification Code',
            text: `Your one-time admin verification code is: ${otp}. It expires in 5 minutes.`,
          }),
        });
        if (emailResp.ok) {
          deliveryMode = 'email';
        }
      } catch {
        deliveryMode = 'secure-preview';
      }
    }

    res.json({
      challengeId,
      role,
      maskedEmail,
      expiresInSeconds: 300,
      deliveryMode,
      ...(deliveryMode === 'secure-preview' ? { previewOtp: otp } : {}),
    });
  });

  // Step 2: Verify 6-digit OTP and issue signed Admin JWT
  app.post('/api/admin/auth/verify-otp', requireFirebaseAuth, (req: Request, res: Response) => {
    const claims = (req as Request & { authUser: VerifiedUserClaims }).authUser;
    const { challengeId, otp } = req.body as { challengeId?: string; otp?: string };
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rl = checkAdminLoginRateLimit(`otp:${ip}:${claims.uid}`);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many verification attempts. Try again in ${rl.retryAfterSec}s.`,
      });
      return;
    }

    if (!challengeId || !otp || !/^\d{6}$/.test(otp.trim())) {
      res.status(400).json({ error: 'Enter a valid 6-digit verification code.' });
      return;
    }

    const challenge = otpChallenges.get(challengeId);
    if (!challenge || challenge.uid !== claims.uid) {
      res.status(400).json({ error: 'Verification challenge not found or invalid.' });
      return;
    }

    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeId);
      res.status(400).json({ error: 'Verification code expired. Request a new code.' });
      return;
    }

    const expectedBuf = Buffer.from(challenge.otpHash, 'hex');
    const actualBuf = Buffer.from(hashOtp(challengeId, otp.trim()), 'hex');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      challenge.attemptsLeft -= 1;
      if (challenge.attemptsLeft <= 0) {
        otpChallenges.delete(challengeId);
        res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please restart login.' });
        return;
      }
      res.status(401).json({
        error: `Incorrect OTP code. ${challenge.attemptsLeft} attempt(s) remaining.`,
      });
      return;
    }

    otpChallenges.delete(challengeId);
    const jti = crypto.randomBytes(10).toString('hex');
    const { token, exp } = signAdminJwt({
      uid: challenge.uid,
      email: challenge.email,
      role: challenge.role,
      jti,
    });

    recordServerAudit({
      adminId: challenge.uid,
      adminEmail: challenge.email,
      adminRole: challenge.role,
      action: 'ADMIN_LOGIN_2FA_VERIFIED',
      details: `Admin authenticated with 2FA OTP (${challenge.role}).`,
      encryptedPayload: encryptSensitive(`ip=${ip};jti=${jti}`),
    });

    res.json({
      adminToken: token,
      role: challenge.role,
      email: challenge.email,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  app.post('/api/admin/auth/logout', requireFirebaseAuth, requireAdminJwt(), (req: Request, res: Response) => {
    const adminUser = (req as Request & { adminUser: AdminJwtPayload }).adminUser;
    revokedAdminJtis.add(adminUser.jti);
    recordServerAudit({
      adminId: adminUser.uid,
      adminEmail: adminUser.email,
      adminRole: adminUser.role,
      action: 'ADMIN_LOGOUT',
      details: 'Admin session terminated.',
    });
    res.json({ ok: true });
  });

  app.get('/api/admin/presence', requireFirebaseAuth, requireAdminJwt(), (_req: Request, res: Response) => {
    res.json(buildPresenceSnapshot());
  });

  app.get('/api/admin/audit-logs', requireFirebaseAuth, requireAdminJwt(), (_req: Request, res: Response) => {
    res.json({ logs: serverAuditLogs });
  });

  app.post('/api/admin/audit-logs', requireFirebaseAuth, requireAdminJwt(), (req: Request, res: Response) => {
    const adminUser = (req as Request & { adminUser: AdminJwtPayload }).adminUser;
    const { action, targetUserId, details, sensitiveContext } = req.body as {
      action?: string;
      targetUserId?: string;
      details?: string;
      sensitiveContext?: string;
    };
    if (!action || !details) {
      res.status(400).json({ error: 'Action and details are required.' });
      return;
    }
    const encryptedPayload = sensitiveContext ? encryptSensitive(sensitiveContext) : undefined;
    recordServerAudit({
      adminId: adminUser.uid,
      adminEmail: adminUser.email,
      adminRole: adminUser.role,
      action: action.slice(0, 80),
      targetUserId: targetUserId?.slice(0, 128),
      details: details.slice(0, 500),
      encryptedPayload,
    });
    res.json({ ok: true, encryptedPayload });
  });

  app.post(
    '/api/admin/notify',
    requireFirebaseAuth,
    requireAdminJwt(['Super Admin', 'Admin', 'Moderator']),
    (req: Request, res: Response) => {
      const adminUser = (req as Request & { adminUser: AdminJwtPayload }).adminUser;
      const { userId, title, message, type = 'info' } = req.body as {
        userId?: string;
        title?: string;
        message?: string;
        type?: 'info' | 'warning' | 'security';
      };
      if (!userId || !title || !message) {
        res.status(400).json({ error: 'userId, title, and message are required.' });
        return;
      }

      const targetSockets = userSockets.get(userId);
      let deliveredRealtime = 0;
      if (targetSockets) {
        const wsMsg = JSON.stringify({
          type: 'admin_notification',
          notification: { title, message, type, sentBy: adminUser.email, createdAt: new Date().toISOString() },
        });
        for (const sock of targetSockets) {
          if (sock.readyState === WebSocket.OPEN) {
            sock.send(wsMsg);
            deliveredRealtime += 1;
          }
        }
      }

      recordServerAudit({
        adminId: adminUser.uid,
        adminEmail: adminUser.email,
        adminRole: adminUser.role,
        action: 'SEND_USER_NOTIFICATION',
        targetUserId: userId,
        details: `Sent ${type} alert "${title}" (${deliveredRealtime} live socket(s)).`,
      });

      res.json({ ok: true, deliveredRealtime });
    }
  );

  app.post(
    '/api/admin/user-enforcement',
    requireFirebaseAuth,
    requireAdminJwt(['Super Admin', 'Admin', 'Moderator']),
    (req: Request, res: Response) => {
      const adminUser = (req as Request & { adminUser: AdminJwtPayload }).adminUser;
      const { userId, action, details = '' } = req.body as {
        userId?: string;
        action?: 'BLOCK_USER' | 'UNBLOCK_USER' | 'DELETE_USER' | 'EDIT_USER' | 'CHANGE_ROLE' | 'RESET_PASSWORD';
        details?: string;
      };
      if (!userId || !action) {
        res.status(400).json({ error: 'userId and action are required.' });
        return;
      }

      if ((action === 'DELETE_USER' || action === 'CHANGE_ROLE') && adminUser.role === 'Moderator') {
        res.status(403).json({ error: 'Moderators cannot delete users or modify admin roles.' });
        return;
      }

      if (action === 'BLOCK_USER' || action === 'DELETE_USER') {
        const targetSockets = userSockets.get(userId);
        if (targetSockets) {
          for (const sock of targetSockets) {
            if (sock.readyState === WebSocket.OPEN) {
              sock.send(
                JSON.stringify({
                  type: 'account_enforced',
                  reason: action === 'BLOCK_USER' ? 'blocked' : 'deleted',
                })
              );
              sock.close(4003, 'Account disabled by administrator');
            }
          }
          userSockets.delete(userId);
        }
        for (const sess of liveSessions.values()) {
          if (sess.userId === userId && sess.sessionStatus !== 'Ended') {
            sess.sessionStatus = 'Ended';
            sess.logoutTime = Date.now();
          }
        }
        broadcastPresenceToAdmins();
      }

      recordServerAudit({
        adminId: adminUser.uid,
        adminEmail: adminUser.email,
        adminRole: adminUser.role,
        action,
        targetUserId: userId,
        details: details || `${action} performed on user ${userId}`,
        encryptedPayload: encryptSensitive(`actor=${adminUser.email};target=${userId};action=${action}`),
      });

      res.json({ ok: true });
    }
  );

  app.use('/api/ai', requireFirebaseAuth);

  // 1. AI Medical Report Analyzer
  app.post('/api/ai/analyze-report', async (req: Request, res: Response) => {
    try {
      const { fileData, mimeType, reportText, language = 'English', profileSummary = '' } = req.body as {
        fileData?: string;
        mimeType?: string;
        reportText?: string;
        language?: string;
        profileSummary?: string;
      };

      if (!fileData && !reportText) {
        res.status(400).json({ error: 'Please upload a medical report image/PDF or paste report text.' });
        return;
      }

      const ai = getAI();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (fileData && mimeType) {
        const cleanBase64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
        parts.push({
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        });
      }

      parts.push({
        text: `Perform complete OCR text extraction and clinical lab interpretation on this medical report.
Respond in ${language}.
Patient context: ${profileSummary || 'Adult patient'}.
${reportText ? `Provided report text:\n${reportText}` : ''}

Instructions:
1. Extract the full raw OCR text accurately.
2. List every biomarker/test found with its measured value, unit, normal reference range, status ('Normal' | 'Borderline' | 'Abnormal' | 'Critical'), simple plain-language explanation, and possible causes if outside normal range.
3. Provide an overall plain-language summary and specific questions the patient should ask their doctor.
4. Always note that this is educational analysis and not a medical diagnosis.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: { parts },
        config: {
          systemInstruction: `You are an empathetic clinical health educator explaining lab reports in simple, accurate ${language}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reportTitle: { type: Type.STRING },
              reportDate: { type: Type.STRING },
              extractedOcrText: { type: Type.STRING },
              overallSummary: { type: Type.STRING },
              tests: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    value: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    referenceRange: { type: Type.STRING },
                    status: { type: Type.STRING },
                    simpleExplanation: { type: Type.STRING },
                    possibleCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['name', 'value', 'referenceRange', 'status', 'simpleExplanation'],
                },
              },
              doctorQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['reportTitle', 'extractedOcrText', 'overallSummary', 'tests', 'doctorQuestions'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, {
        reportTitle: 'Medical Report Analysis',
        reportDate: new Date().toISOString().slice(0, 10),
        extractedOcrText: response.text ?? '',
        overallSummary: 'Unable to structure report automatically. Please review extracted text.',
        tests: [],
        doctorQuestions: [],
        nextSteps: [],
      });

      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to analyze medical report');
    }
  });

  // 2. AI Symptom Checker & Emergency Triage
  app.post('/api/ai/symptom-check', async (req: Request, res: Response) => {
    try {
      const { symptoms, history = [], language = 'English', profileSummary = '' } = req.body as {
        symptoms: string;
        history?: Array<{ role: string; text: string }>;
        language?: string;
        profileSummary?: string;
      };

      if (!symptoms?.trim()) {
        res.status(400).json({ error: 'Please describe your symptoms.' });
        return;
      }

      const ai = getAI();
      const historyText = history.map((h) => `${h.role}: ${h.text}`).join('\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Patient context: ${profileSummary || 'General adult'}
Language: ${language}
Conversation so far:
${historyText}
Latest patient message: ${symptoms}

Act like a careful virtual triage clinician. Ask targeted follow-up questions if needed, evaluate red-flag symptoms strictly, classify urgencyLevel as exactly one of: "Normal", "Moderate", "Urgent", or "Emergency".
If chest pain, severe shortness of breath, sudden weakness/slurred speech, uncontrolled bleeding, anaphylaxis, loss of consciousness, or suicidal crisis are present, classify as "Emergency" and populate firstAidSteps.
Never state a definitive diagnosis—present possibleConditions as educational possibilities only.`,
        config: {
          systemInstruction: `You are a careful medical triage educator communicating clearly in ${language}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgencyLevel: { type: Type.STRING },
              urgencyReason: { type: Type.STRING },
              followUpQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              possibleConditions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    likelihoodNote: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['name', 'description'],
                },
              },
              careRecommendation: { type: Type.STRING },
              homeCareTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              whenToSeekMedicalCare: { type: Type.ARRAY, items: { type: Type.STRING } },
              firstAidSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              showNearbyHospitals: { type: Type.BOOLEAN },
            },
            required: ['urgencyLevel', 'urgencyReason', 'followUpQuestions', 'possibleConditions', 'careRecommendation', 'homeCareTips'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Received malformed response from AI triage service.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to check symptoms');
    }
  });

  // 2b & 15. Nearby Hospitals & Clinics via Google Maps Grounding
  app.post('/api/ai/nearby-care', async (req: Request, res: Response) => {
    try {
      const { lat, lng, query = 'nearby hospitals and urgent care clinics', language = 'English' } = req.body as {
        lat?: number;
        lng?: number;
        query?: string;
        language?: string;
      };

      const ai = getAI();
      const config: Record<string, unknown> = {
        tools: [{ googleMaps: {} }],
      };

      if (typeof lat === 'number' && typeof lng === 'number') {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: lat,
              longitude: lng,
            },
          },
        };
      }

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Find ${query}. List top nearby emergency hospitals and medical clinics with distance/address notes if known. Respond in ${language}.`,
        config,
      });

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const places = groundingChunks
        .filter((c) => Boolean(c.maps?.uri))
        .map((c) => ({
          title: c.maps?.title || 'Medical Facility',
          uri: c.maps?.uri || '',
          snippet: c.maps?.placeAnswerSources?.reviewSnippets?.[0]?.review || '',
        }));

      res.json({
        summary: response.text || 'Nearby care locations retrieved.',
        places,
      });
    } catch (err) {
      handleAIError(res, err, 'Failed to locate nearby hospitals');
    }
  });

  // 3. AI Medicine Scanner
  app.post('/api/ai/scan-medicine', async (req: Request, res: Response) => {
    try {
      const { fileData, mimeType, medicineQuery, currentMedications = [], language = 'English' } = req.body as {
        fileData?: string;
        mimeType?: string;
        medicineQuery?: string;
        currentMedications?: string[];
        language?: string;
      };

      if (!fileData && !medicineQuery?.trim()) {
        res.status(400).json({ error: 'Please upload a medicine strip/bottle photo or enter a medicine name.' });
        return;
      }

      const ai = getAI();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (fileData && mimeType) {
        const cleanBase64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
        parts.push({ inlineData: { mimeType, data: cleanBase64 } });
      }

      parts.push({
        text: `Identify this medicine from the image or name (${medicineQuery || 'see image'}).
Respond in ${language}.
Current active medications for this patient: ${currentMedications.length ? currentMedications.join(', ') : 'None logged'}.
Explain uses, typical dosage guidance, common side effects, key warnings/interactions, and storage instructions.
Also check carefully whether this medicine duplicates or shares the exact same active ingredient with any of the patient's current active medications.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: { parts },
        config: {
          systemInstruction: `You are a clinical pharmacist educator providing clear medication safety information in ${language}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              medicineName: { type: Type.STRING },
              activeIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              category: { type: Type.STRING },
              uses: { type: Type.ARRAY, items: { type: Type.STRING } },
              dosageGuidance: { type: Type.STRING },
              sideEffects: { type: Type.ARRAY, items: { type: Type.STRING } },
              warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              storage: { type: Type.STRING },
              isDuplicate: { type: Type.BOOLEAN },
              duplicateDetails: { type: Type.STRING },
            },
            required: ['medicineName', 'activeIngredients', 'uses', 'dosageGuidance', 'sideEffects', 'warnings', 'storage', 'isDuplicate'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not parse medicine details.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to scan medicine');
    }
  });

  // 4. AI Prescription Reader
  app.post('/api/ai/read-prescription', async (req: Request, res: Response) => {
    try {
      const { fileData, mimeType, prescriptionText, language = 'English' } = req.body as {
        fileData?: string;
        mimeType?: string;
        prescriptionText?: string;
        language?: string;
      };

      if (!fileData && !prescriptionText?.trim()) {
        res.status(400).json({ error: 'Please upload a prescription image or paste prescription notes.' });
        return;
      }

      const ai = getAI();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (fileData && mimeType) {
        const cleanBase64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
        parts.push({ inlineData: { mimeType, data: cleanBase64 } });
      }

      parts.push({
        text: `Read this handwritten or printed prescription carefully. Respond in ${language}.
${prescriptionText ? `Additional text:\n${prescriptionText}` : ''}
Extract every medicine, dosage, frequency (e.g., 1-0-1, twice daily), timing (before/after food), duration, and generate 24-hour reminderTimes (like ["08:00", "20:00"]).
CRITICAL: Explicitly detect and list any unreadable or ambiguous handwriting sections in unreadableSections so the user knows to verify with a pharmacist.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: { parts },
        config: {
          systemInstruction: `You are an expert prescription OCR specialist prioritizing medication safety in ${language}. Never guess ambiguous handwriting silently—flag it in unreadableSections.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rawOcrText: { type: Type.STRING },
              prescriberInfo: { type: Type.STRING },
              unreadableSections: { type: Type.ARRAY, items: { type: Type.STRING } },
              medications: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    dosage: { type: Type.STRING },
                    frequency: { type: Type.STRING },
                    timing: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    confidence: { type: Type.STRING },
                    reminderTimes: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['name', 'dosage', 'frequency', 'timing', 'confidence', 'reminderTimes'],
                },
              },
              safetyNote: { type: Type.STRING },
            },
            required: ['rawOcrText', 'unreadableSections', 'medications', 'safetyNote'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not read prescription.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to read prescription');
    }
  });

  // 5. AI Food Recognition
  app.post('/api/ai/analyze-food', async (req: Request, res: Response) => {
    try {
      const { fileData, mimeType, mealDescription, language = 'English' } = req.body as {
        fileData?: string;
        mimeType?: string;
        mealDescription?: string;
        language?: string;
      };

      if (!fileData && !mealDescription?.trim()) {
        res.status(400).json({ error: 'Please upload a meal photo or describe what you ate.' });
        return;
      }

      const ai = getAI();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (fileData && mimeType) {
        const cleanBase64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
        parts.push({ inlineData: { mimeType, data: cleanBase64 } });
      }

      parts.push({
        text: `Identify all food items in this meal (${mealDescription || 'see image'}). Respond in ${language}.
Estimate total calories, protein (g), carbs (g), fat (g), fiber (g), and sugar (g), give a meal nutrition score (0-100), and suggest healthier swaps/alternatives.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: { parts },
        config: {
          systemInstruction: `You are a registered clinical nutritionist analyzing meals accurately in ${language}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mealTitle: { type: Type.STRING },
              detectedItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    portion: { type: Type.STRING },
                    calories: { type: Type.NUMBER },
                  },
                  required: ['name', 'portion', 'calories'],
                },
              },
              totalCalories: { type: Type.NUMBER },
              proteinG: { type: Type.NUMBER },
              carbsG: { type: Type.NUMBER },
              fatG: { type: Type.NUMBER },
              fiberG: { type: Type.NUMBER },
              sugarG: { type: Type.NUMBER },
              nutritionScore: { type: Type.NUMBER },
              healthierAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
              dietaryNotes: { type: Type.STRING },
            },
            required: ['mealTitle', 'detectedItems', 'totalCalories', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sugarG', 'healthierAlternatives'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not analyze food items.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to analyze food');
    }
  });

  // 26. AI Image Analysis (Skin rashes, Wounds, Burns, Eyes, Nails)
  app.post('/api/ai/analyze-image', async (req: Request, res: Response) => {
    try {
      const { fileData, mimeType, category = 'Skin Rash', notes = '', language = 'English' } = req.body as {
        fileData?: string;
        mimeType?: string;
        category?: string;
        notes?: string;
        language?: string;
      };

      if (!fileData || !mimeType) {
        res.status(400).json({ error: 'Please upload an image for visual educational analysis.' });
        return;
      }

      const ai = getAI();
      const cleanBase64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            { inlineData: { mimeType, data: cleanBase64 } },
            {
              text: `Analyze this ${category} image for educational health guidance. Respond in ${language}.
User notes: ${notes || 'None'}.
Provide objective visual observations, educational information about common causes, a confidence level (e.g., "Moderate confidence — visual inspection only"), severity indicator ("Mild" | "Moderate" | "Needs Prompt Review"), safe general care tips, and clear guidance to consult a qualified healthcare professional for diagnosis.`,
            },
          ],
        },
        config: {
          systemInstruction: `You are a dermatology & wound-care health educator communicating in ${language}. Always emphasize that visual AI cannot replace an in-person clinical exam.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              visualObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
              educationalSummary: { type: Type.STRING },
              possibleFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
              confidenceLevel: { type: Type.STRING },
              severityIndicator: { type: Type.STRING },
              safeCareTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              redFlagsToWatch: { type: Type.ARRAY, items: { type: Type.STRING } },
              consultationAdvice: { type: Type.STRING },
            },
            required: ['category', 'visualObservations', 'educationalSummary', 'confidenceLevel', 'severityIndicator', 'safeCareTips', 'consultationAdvice'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not complete image analysis.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to analyze clinical image');
    }
  });

  // 10 & 16. AI Health Chatbot & Voice Health Assistant
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { message, topic = 'General', history = [], profileSummary = '', language = 'English', voiceMode = false } = req.body as {
        message: string;
        topic?: string;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
        profileSummary?: string;
        language?: string;
        voiceMode?: boolean;
      };

      if (!message?.trim()) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const ai = getAI();
      const formattedHistory = history.slice(-12).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Active Health Topic: ${topic}
Patient Profile Context: ${profileSummary}
Recent Chat History:
${formattedHistory}

Latest User Message: ${message}`,
        config: {
          systemInstruction: `You are PulseCare, a compassionate, medically grounded personal health assistant responding in ${language}.
${voiceMode ? 'Keep your answer natural, conversational, warm, and concise (2-4 spoken sentences) so it sounds great when read aloud via Text-to-Speech.' : 'Provide clear, well-structured, practical guidance with bullet points where helpful.'}
Always advise seeking emergency care immediately if red-flag symptoms are described, and clarify you provide health education rather than formal diagnosis.`,
        },
      });

      res.json({ reply: response.text || 'I could not generate a response right now.' });
    } catch (err) {
      handleAIError(res, err, 'Failed to process health chat');
    }
  });

  // 6, 7, 8, 9, 11, 12, 18, 19, 21. Specialized AI Coaches & Analyzers
  app.post('/api/ai/coach', async (req: Request, res: Response) => {
    try {
      const { coachType, payload = {}, language = 'English', profileSummary = '' } = req.body as {
        coachType:
          | 'nutrition'
          | 'workout'
          | 'sleep'
          | 'mental'
          | 'risk_prediction'
          | 'health_insights'
          | 'disease_education'
          | 'doctor_prep'
          | 'pregnancy_med_safety';
        payload?: Record<string, unknown>;
        language?: string;
        profileSummary?: string;
      };

      const ai = getAI();
      let prompt = '';
      let schema: Record<string, unknown> = {};

      if (coachType === 'nutrition') {
        prompt = `Create a personalized 1-day meal plan, grocery shopping list, 2 healthy recipes, meal reminder timing, and daily water intake recommendation in ${language}.
Patient: ${profileSummary}. Preferences/Goal: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            dailyCalorieTarget: { type: Type.NUMBER },
            waterTargetLiters: { type: Type.NUMBER },
            meals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slot: { type: Type.STRING },
                  time: { type: Type.STRING },
                  title: { type: Type.STRING },
                  calories: { type: Type.NUMBER },
                  proteinG: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
                required: ['slot', 'time', 'title', 'calories'],
              },
            },
            groceryList: { type: Type.ARRAY, items: { type: Type.STRING } },
            recipes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  prepTime: { type: Type.STRING },
                  ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                  steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['name', 'prepTime', 'ingredients', 'steps'],
              },
            },
          },
          required: ['dailyCalorieTarget', 'waterTargetLiters', 'meals', 'groceryList', 'recipes'],
        };
      } else if (coachType === 'workout') {
        prompt = `Generate an injury-safe personalized workout plan in ${language}.
Patient: ${profileSummary}. Injuries/Focus/Feedback: ${JSON.stringify(payload)}.
Map each exercise to one of these visual animation keys when appropriate: "squat", "plank", "pushup", "birddog", "stretch".`;
        schema = {
          type: Type.OBJECT,
          properties: {
            planTitle: { type: Type.STRING },
            adjustmentNote: { type: Type.STRING },
            durationMinutes: { type: Type.NUMBER },
            exercises: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  setsReps: { type: Type.STRING },
                  durationSec: { type: Type.NUMBER },
                  animationKey: { type: Type.STRING },
                  injurySafeNote: { type: Type.STRING },
                  instructions: { type: Type.STRING },
                },
                required: ['name', 'setsReps', 'durationSec', 'animationKey', 'instructions'],
              },
            },
          },
          required: ['planTitle', 'adjustmentNote', 'durationMinutes', 'exercises'],
        };
      } else if (coachType === 'sleep') {
        prompt = `Analyze the user's sleep habits and generate a sleep score, detected irregular sleep habits, a personalized bedtime routine, and 2 relaxation exercises in ${language}.
Patient: ${profileSummary}. Sleep logs: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            sleepScore: { type: Type.NUMBER },
            irregularHabitsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
            bedtimeRoutine: { type: Type.ARRAY, items: { type: Type.STRING } },
            relaxationExercises: { type: Type.ARRAY, items: { type: Type.STRING } },
            coachingSummary: { type: Type.STRING },
          },
          required: ['sleepScore', 'irregularHabitsDetected', 'bedtimeRoutine', 'relaxationExercises', 'coachingSummary'],
        };
      } else if (coachType === 'mental') {
        prompt = `Analyze mood and stress signals from the user's check-in and journal entry in ${language}.
Provide supportive mood analysis, stress level ("Low" | "Moderate" | "Elevated"), 3 positive affirmations, a short meditation guide, and a motivational message.
Input: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            moodSummary: { type: Type.STRING },
            stressLevel: { type: Type.STRING },
            affirmations: { type: Type.ARRAY, items: { type: Type.STRING } },
            meditationGuidance: { type: Type.STRING },
            motivationalMessage: { type: Type.STRING },
          },
          required: ['moodSummary', 'stressLevel', 'affirmations', 'meditationGuidance', 'motivationalMessage'],
        };
      } else if (coachType === 'risk_prediction') {
        prompt = `Based on the patient's profile, habits, and wearable metrics, estimate educational future health risk indicators for Diabetes, Hypertension, Obesity, Heart Disease, and Sleep Disorders in ${language}.
Patient: ${profileSummary}. Metrics: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            risks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  condition: { type: Type.STRING },
                  riskPercentage: { type: Type.NUMBER },
                  riskBand: { type: Type.STRING },
                  contributingFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
                  preventionTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['condition', 'riskPercentage', 'riskBand', 'contributingFactors', 'preventionTips'],
              },
            },
            disclaimer: { type: Type.STRING },
          },
          required: ['risks', 'disclaimer'],
        };
      } else if (coachType === 'health_insights') {
        prompt = `Generate a structured ${payload.period || 'Weekly'} AI Health Insights report in ${language}.
Include Health Score (0-100), Improvements, Risk Areas, and Personalized Advice.
Patient: ${profileSummary}. Data: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            period: { type: Type.STRING },
            healthScore: { type: Type.NUMBER },
            executiveSummary: { type: Type.STRING },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            riskAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
            personalizedAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['period', 'healthScore', 'executiveSummary', 'improvements', 'riskAreas', 'personalizedAdvice'],
        };
      } else if (coachType === 'disease_education') {
        prompt = `Explain the health condition "${payload.condition || 'Hypertension'}" in simple, clear ${language}.
Include causes, symptoms, risk factors, prevention, treatment options, and lifestyle tips.`;
        schema = {
          type: Type.OBJECT,
          properties: {
            conditionName: { type: Type.STRING },
            overview: { type: Type.STRING },
            causes: { type: Type.ARRAY, items: { type: Type.STRING } },
            symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
            riskFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            prevention: { type: Type.ARRAY, items: { type: Type.STRING } },
            treatmentOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            lifestyleTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['conditionName', 'overview', 'causes', 'symptoms', 'riskFactors', 'prevention', 'treatmentOptions', 'lifestyleTips'],
        };
      } else if (coachType === 'doctor_prep') {
        prompt = `Prepare a structured doctor appointment briefing in ${language}.
Summarize symptoms, recent abnormal tests, active medications, generate smart questions to ask the doctor, and create concise visit notes.
Patient: ${profileSummary}. Context: ${JSON.stringify(payload)}`;
        schema = {
          type: Type.OBJECT,
          properties: {
            symptomSummary: { type: Type.STRING },
            keyTalkingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
            doctorQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            visitChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['symptomSummary', 'keyTalkingPoints', 'doctorQuestions', 'visitChecklist'],
        };
      } else if (coachType === 'pregnancy_med_safety') {
        prompt = `Provide educational medicine safety information for pregnancy/breastfeeding for "${payload.medicineName || ''}" in ${language}.
Always emphasize consulting an OB/GYN before taking any medication.`;
        schema = {
          type: Type.OBJECT,
          properties: {
            medicineName: { type: Type.STRING },
            safetyTier: { type: Type.STRING },
            trimesterNotes: { type: Type.STRING },
            saferAlternativesToDiscuss: { type: Type.ARRAY, items: { type: Type.STRING } },
            obgynAdvice: { type: Type.STRING },
          },
          required: ['medicineName', 'safetyTier', 'trimesterNotes', 'obgynAdvice'],
        };
      }

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          systemInstruction: `You are PulseCare AI clinical wellness specialist responding strictly in ${language}.`,
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const parsed = parseJsonSafe(response.text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Unable to structure AI coach response.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      handleAIError(res, err, 'Failed to generate AI coaching plan');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlStr = request.url || '';
    if (!urlStr.startsWith('/ws/presence')) {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', async (ws, request) => {
    let connectionUserId = '';
    let connectionSessionId = '';
    let isAdminSubscriber = false;

    try {
      const parsedUrl = new URL(request.url || '/ws/presence', 'http://localhost');
      const token = parsedUrl.searchParams.get('token') || '';
      const sessionId = parsedUrl.searchParams.get('sessionId') || `sess_${crypto.randomBytes(8).toString('hex')}`;
      const displayName = (parsedUrl.searchParams.get('name') || 'Health Member').slice(0, 120);

      if (!token) {
        ws.close(4001, 'Missing authentication token');
        return;
      }

      const claims = await verifyFirebaseJwt(token);
      connectionUserId = claims.uid;
      connectionSessionId = sessionId;

      const uaHeader = String(request.headers['user-agent'] || '');
      const { device, browser, operatingSystem } = parseUserAgent(uaHeader);
      const rawIp =
        String(request.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
        request.socket.remoteAddress ||
        'unknown';
      const country =
        String(
          request.headers['cf-ipcountry'] ||
            request.headers['x-vercel-ip-country'] ||
            request.headers['x-appengine-country'] ||
            ''
        ).trim() || 'Direct / Local';
      const city =
        String(
          request.headers['x-vercel-ip-city'] ||
            request.headers['x-appengine-city'] ||
            ''
        ).trim() || 'Detected Region';

      const existingSess = liveSessions.get(connectionSessionId);
      const now = Date.now();
      liveSessions.set(connectionSessionId, {
        id: connectionSessionId,
        userId: claims.uid,
        userName: displayName,
        userEmail: claims.email || (claims.provider === 'anonymous' ? 'Guest Session' : ''),
        provider: claims.provider,
        loginTime: existingSess?.loginTime || now,
        lastActivity: now,
        device,
        browser,
        operatingSystem,
        maskedIp: maskIpAddress(rawIp),
        encryptedIp: encryptSensitive(rawIp),
        country,
        city,
        sessionStatus: 'Online',
      });

      if (!userSockets.has(connectionUserId)) {
        userSockets.set(connectionUserId, new Set());
      }
      userSockets.get(connectionUserId)!.add(ws);
      broadcastPresenceToAdmins();

      ws.on('message', (rawMsg) => {
        try {
          const msg = JSON.parse(rawMsg.toString()) as {
            type?: string;
            active?: boolean;
            adminToken?: string;
            name?: string;
          };
          const sess = liveSessions.get(connectionSessionId);
          if (msg.type === 'heartbeat' && sess) {
            if (msg.active !== false) {
              sess.lastActivity = Date.now();
              sess.sessionStatus = 'Online';
            } else if (Date.now() - sess.lastActivity > 120_000) {
              sess.sessionStatus = 'Idle';
            }
            if (msg.name) {
              sess.userName = msg.name.slice(0, 120);
            }
            broadcastPresenceToAdmins();
          } else if (msg.type === 'logout' && sess) {
            sess.sessionStatus = 'Ended';
            sess.logoutTime = Date.now();
            broadcastPresenceToAdmins();
          } else if (msg.type === 'subscribe_admin' && msg.adminToken) {
            const adminClaims = verifyAdminJwt(msg.adminToken);
            if (adminClaims.uid === connectionUserId) {
              isAdminSubscriber = true;
              adminSockets.add(ws);
              ws.send(JSON.stringify(buildPresenceSnapshot()));
            }
          }
        } catch {
          // Ignore malformed client frames
        }
      });

      ws.on('close', () => {
        if (isAdminSubscriber) {
          adminSockets.delete(ws);
        }
        if (connectionUserId && userSockets.has(connectionUserId)) {
          const set = userSockets.get(connectionUserId)!;
          set.delete(ws);
          if (set.size === 0) {
            userSockets.delete(connectionUserId);
          }
        }
        const sess = liveSessions.get(connectionSessionId);
        if (sess && sess.sessionStatus !== 'Ended') {
          sess.sessionStatus = 'Ended';
          sess.logoutTime = Date.now();
          broadcastPresenceToAdmins();
        }
      });
    } catch {
      ws.close(4001, 'Unauthorized socket connection');
    }
  });

  // Periodic inactivity & session timeout monitor (every 10 seconds)
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const sess of liveSessions.values()) {
      if (sess.sessionStatus === 'Online' && now - sess.lastActivity > 120_000) {
        sess.sessionStatus = 'Idle';
        changed = true;
      } else if (
        (sess.sessionStatus === 'Online' || sess.sessionStatus === 'Idle') &&
        now - sess.lastActivity > 900_000
      ) {
        sess.sessionStatus = 'TimedOut';
        sess.logoutTime = now;
        changed = true;
        const socks = userSockets.get(sess.userId);
        if (socks) {
          for (const sock of socks) {
            if (sock.readyState === WebSocket.OPEN) {
              sock.send(JSON.stringify({ type: 'session_timeout' }));
            }
          }
        }
      }
    }
    if (changed || adminSockets.size > 0) {
      broadcastPresenceToAdmins();
    }
  }, 10_000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseCare server + WebSocket presence running on http://localhost:${PORT}`);
  });
}

startServer();
