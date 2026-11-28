import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  appleProvider,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  mapAuthError,
  OperationType,
} from '../lib/firebase';
import { apiFetch } from '../lib/apiClient';
import { detectClientEnvironment, presenceSocket } from '../lib/presenceClient';

export type AdminRole = 'Super Admin' | 'Admin' | 'Moderator';
export type UserRole = 'User' | AdminRole;

const BOOTSTRAPPED_OWNER_EMAIL = 'sravankumarj701@gmail.com';

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  profilePhoto?: string;
  gender?: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  dob?: string;
  provider: 'password' | 'google.com' | 'apple.com' | 'anonymous';
  emailVerified: boolean;
  profileSetupCompleted: boolean;
  isOnline: boolean;
  accountStatus: 'Active' | 'Blocked';
  role: UserRole;
  isPremium: boolean;
}

export interface AdminSessionState {
  token: string;
  role: AdminRole;
  email: string;
  expiresAt: string;
}

export interface HealthOnboardingProfile {
  heightCm?: number;
  weightKg?: number;
  age?: number;
  bloodGroup?: string;
  emergencyContact?: string;
  allergies?: string;
  medicalConditions?: string;
  healthGoals?: string;
  skipped: boolean;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  userRecord: UserRecord | null;
  healthProfile: HealthOnboardingProfile | null;
  authReady: boolean;
  sessionExpiresAt: string | null;
  adminSession: AdminSessionState | null;
  isAdminAccount: boolean;
  setAdminSession: (session: AdminSessionState | null) => void;
  adminLogout: () => Promise<void>;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;

  loginWithEmail: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  registerWithEmail: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    dob: string;
    gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  }) => Promise<void>;
  loginWithGoogle: (rememberMe?: boolean) => Promise<void>;
  loginWithApple: (rememberMe?: boolean) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerified: () => Promise<boolean>;
  saveHealthOnboarding: (data: HealthOnboardingProfile) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeStr(val: string | undefined, maxLen: number): string {
  if (!val) return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userRecord, setUserRecord] = useState<UserRecord | null>(null);
  const [healthProfile, setHealthProfile] = useState<HealthOnboardingProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionState | null>(null);
  const [isAdminAccount, setIsAdminAccount] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const activeSessionIdRef = useRef<string | null>(null);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const ensureAdminBootstrap = useCallback(async (fbUser: FirebaseUser): Promise<boolean> => {
    const isOwnerEmail =
      fbUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL && fbUser.emailVerified;

    try {
      const adminRef = doc(db, 'admins', fbUser.uid);
      const snap = await getDoc(adminRef);
      if (snap.exists()) {
        const data = snap.data() as { active?: boolean };
        return Boolean(data.active);
      }
      if (isOwnerEmail) {
        await setDoc(adminRef, {
          id: fbUser.uid,
          email: sanitizeStr(fbUser.email || BOOTSTRAPPED_OWNER_EMAIL, 160),
          fullName: sanitizeStr(fbUser.displayName || 'Super Admin', 120),
          role: 'Super Admin',
          active: true,
          twoFactorEnabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      }
    } catch {
      // Non-admin users receive permission-denied on missing docs; treat as non-admin cleanly
    }
    return isOwnerEmail;
  }, []);

  const startSessionTracking = useCallback(
    async (fbUser: FirebaseUser, displayName: string) => {
      const env = detectClientEnvironment();
      const sessionId =
        activeSessionIdRef.current ||
        `sess_${fbUser.uid.slice(0, 8)}_${Date.now().toString(36)}`;
      activeSessionIdRef.current = sessionId;

      try {
        await setDoc(
          doc(db, 'sessions', sessionId),
          {
            id: sessionId,
            userId: fbUser.uid,
            userName: sanitizeStr(displayName, 120) || 'Health Member',
            userEmail: sanitizeStr(fbUser.email || (fbUser.isAnonymous ? 'Guest' : ''), 160),
            loginTime: serverTimestamp(),
            lastActivity: serverTimestamp(),
            device: env.device,
            browser: sanitizeStr(env.browser, 60),
            operatingSystem: sanitizeStr(env.operatingSystem, 60),
            country: 'Detected Region',
            city: 'Active Client',
            sessionStatus: 'Online',
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('Firestore session telemetry write skipped:', err);
      }

      await presenceSocket.connect(sessionId, displayName).catch(() => null);
    },
    []
  );

  const syncUserDocument = useCallback(
    async (
      fbUser: FirebaseUser,
      extras?: {
        fullName?: string;
        phone?: string;
        dob?: string;
        gender?: UserRecord['gender'];
        providerOverride?: UserRecord['provider'];
      }
    ): Promise<UserRecord> => {
      const userPath = `users/${fbUser.uid}`;
      const userRef = doc(db, 'users', fbUser.uid);

      let existingData: Record<string, unknown> | null = null;
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          existingData = snap.data();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userPath);
      }

      if (existingData && existingData.accountStatus === 'Blocked') {
        await signOut(auth);
        throw new Error('Your account has been suspended by an administrator.');
      }

      const rawProvider =
        extras?.providerOverride ||
        (fbUser.isAnonymous
          ? 'anonymous'
          : (fbUser.providerData[0]?.providerId as UserRecord['provider']) || 'password');
      const provider: UserRecord['provider'] = ['password', 'google.com', 'apple.com', 'anonymous'].includes(
        rawProvider
      )
        ? rawProvider
        : 'password';

      const isBootstrappedOwner =
        fbUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL && fbUser.emailVerified;

      if (!existingData) {
        const defaultRole: UserRole = isBootstrappedOwner ? 'Super Admin' : 'User';
        const payload: Record<string, unknown> = {
          id: fbUser.uid,
          fullName:
            sanitizeStr(
              extras?.fullName || fbUser.displayName || (fbUser.isAnonymous ? 'Guest Explorer' : 'Health Member'),
              120
            ) || 'Health Member',
          email: sanitizeStr(fbUser.email || '', 160),
          provider,
          emailVerified: fbUser.emailVerified || fbUser.isAnonymous || provider !== 'password',
          profileSetupCompleted: fbUser.isAnonymous,
          isOnline: true,
          lastLogin: serverTimestamp(),
          lastSeen: serverTimestamp(),
          accountStatus: 'Active',
          role: defaultRole,
          isPremium: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (extras?.phone) payload.phone = sanitizeStr(extras.phone, 30);
        if (fbUser.photoURL) payload.profilePhoto = sanitizeStr(fbUser.photoURL, 500);
        if (extras?.gender) payload.gender = extras.gender;
        if (extras?.dob) payload.dob = sanitizeStr(extras.dob, 20);

        try {
          await setDoc(userRef, payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        }

        const record: UserRecord = {
          id: fbUser.uid,
          fullName: String(payload.fullName),
          email: String(payload.email),
          phone: payload.phone ? String(payload.phone) : undefined,
          profilePhoto: payload.profilePhoto ? String(payload.profilePhoto) : undefined,
          gender: payload.gender as UserRecord['gender'],
          dob: payload.dob ? String(payload.dob) : undefined,
          provider,
          emailVerified: Boolean(payload.emailVerified),
          profileSetupCompleted: Boolean(payload.profileSetupCompleted),
          isOnline: true,
          accountStatus: 'Active',
          role: defaultRole,
          isPremium: false,
        };
        setUserRecord(record);
        return record;
      } else {
        const nextVerified = fbUser.emailVerified || Boolean(existingData.emailVerified) || provider !== 'password';
        const nextRole =
          (existingData.role as UserRole) || (isBootstrappedOwner ? 'Super Admin' : 'User');
        const nextStatus = (existingData.accountStatus as 'Active' | 'Blocked') || 'Active';
        const nextPremium = Boolean(existingData.isPremium);

        try {
          await updateDoc(userRef, {
            emailVerified: nextVerified,
            isOnline: true,
            lastLogin: serverTimestamp(),
            lastSeen: serverTimestamp(),
            ...(existingData.accountStatus ? {} : { accountStatus: 'Active' }),
            ...(existingData.role ? {} : { role: nextRole }),
            ...(typeof existingData.isPremium === 'boolean' ? {} : { isPremium: false }),
            ...(fbUser.photoURL ? { profilePhoto: sanitizeStr(fbUser.photoURL, 500) } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        }

        const record: UserRecord = {
          id: fbUser.uid,
          fullName: String(existingData.fullName || fbUser.displayName || 'Health Member'),
          email: String(existingData.email || fbUser.email || ''),
          phone: existingData.phone ? String(existingData.phone) : undefined,
          profilePhoto: existingData.profilePhoto ? String(existingData.profilePhoto) : fbUser.photoURL || undefined,
          gender: existingData.gender as UserRecord['gender'],
          dob: existingData.dob ? String(existingData.dob) : undefined,
          provider: (existingData.provider as UserRecord['provider']) || provider,
          emailVerified: nextVerified,
          profileSetupCompleted: Boolean(existingData.profileSetupCompleted),
          isOnline: true,
          accountStatus: nextStatus,
          role: nextRole,
          isPremium: nextPremium,
        };
        setUserRecord(record);
        return record;
      }
    },
    []
  );

  const loadHealthProfile = useCallback(async (uid: string) => {
    const path = `users/${uid}/healthProfile/details`;
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'healthProfile', 'details'));
      if (snap.exists()) {
        setHealthProfile(snap.data() as HealthOnboardingProfile);
      } else {
        setHealthProfile(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }, []);

  const logout = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    const sessId = activeSessionIdRef.current;
    presenceSocket.disconnect();
    presenceSocket.clearAdminSubscription();

    if (uid) {
      await updateDoc(doc(db, 'users', uid), {
        isOnline: false,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => null);
    }
    if (sessId) {
      await updateDoc(doc(db, 'sessions', sessId), {
        sessionStatus: 'Ended',
        logoutTime: serverTimestamp(),
        lastActivity: serverTimestamp(),
      }).catch(() => null);
      activeSessionIdRef.current = null;
    }

    try {
      await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
      await signOut(auth);
      setUserRecord(null);
      setHealthProfile(null);
      setAdminSession(null);
      setIsAdminAccount(false);
      pushToast('info', 'Signed out securely.');
    } catch (err) {
      pushToast('error', mapAuthError(err));
    }
  }, [pushToast]);

  const adminLogout = useCallback(async () => {
    if (adminSession?.token) {
      await apiFetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
      }).catch(() => null);
    }
    presenceSocket.clearAdminSubscription();
    setAdminSession(null);
    pushToast('info', 'Admin 2FA session locked.');
  }, [adminSession, pushToast]);

  useEffect(() => {
    presenceSocket.setCallbacks({
      onNotification: (n) => {
        pushToast(n.type === 'security' || n.type === 'warning' ? 'error' : 'info', `${n.title}: ${n.message}`);
      },
      onForceLogout: (reason) => {
        pushToast('error', reason);
        void logout();
      },
    });
  }, [pushToast, logout]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const rec = await syncUserDocument(fbUser);
          await loadHealthProfile(fbUser.uid);
          const hasAdminRole = await ensureAdminBootstrap(fbUser);
          setIsAdminAccount(hasAdminRole || ['Super Admin', 'Admin', 'Moderator'].includes(rec.role));
          await startSessionTracking(fbUser, rec.fullName);

          const sessionResp = await apiFetch('/api/auth/session');
          if (sessionResp.ok) {
            const sessionJson = (await sessionResp.json()) as { expiresAt?: string };
            setSessionExpiresAt(sessionJson.expiresAt ?? null);
          }
        } catch (err) {
          console.error('Auth state hydration error:', err);
        }
      } else {
        presenceSocket.disconnect();
        setUserRecord(null);
        setHealthProfile(null);
        setSessionExpiresAt(null);
        setAdminSession(null);
        setIsAdminAccount(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [syncUserDocument, loadHealthProfile, ensureAdminBootstrap, startSessionTracking]);

  // Periodic Firestore presence heartbeat every 60s
  useEffect(() => {
    if (!firebaseUser) return;
    const interval = setInterval(() => {
      const uid = firebaseUser.uid;
      updateDoc(doc(db, 'users', uid), {
        isOnline: true,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => null);

      if (activeSessionIdRef.current) {
        updateDoc(doc(db, 'sessions', activeSessionIdRef.current), {
          lastActivity: serverTimestamp(),
          sessionStatus: 'Online',
        }).catch(() => null);
      }
    }, 60_000);
    return () => clearInterval(interval);
  }, [firebaseUser]);

  const loginWithEmail = async (email: string, password: string, rememberMe: boolean) => {
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserDocument(cred.user);
      pushToast('success', 'Welcome back to AI Health Assistant.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const registerWithEmail = async (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    dob: string;
    gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  }) => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, payload.email.trim(), payload.password);
      await updateProfile(cred.user, { displayName: sanitizeStr(payload.fullName, 120) });
      await sendEmailVerification(cred.user);
      await syncUserDocument(cred.user, {
        fullName: payload.fullName,
        phone: payload.phone,
        dob: payload.dob,
        gender: payload.gender,
        providerOverride: 'password',
      });
      pushToast('success', 'Account created! Verification email sent to your inbox.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const loginWithGoogle = async (rememberMe = true) => {
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserDocument(cred.user, { providerOverride: 'google.com' });
      pushToast('success', `Signed in as ${cred.user.displayName || cred.user.email}`);
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const loginWithApple = async (rememberMe = true) => {
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithPopup(auth, appleProvider);
      await syncUserDocument(cred.user, { providerOverride: 'apple.com' });
      pushToast('success', 'Signed in with Apple.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const loginAsGuest = async () => {
    try {
      await setPersistence(auth, browserSessionPersistence);
      const cred = await signInAnonymously(auth);
      await syncUserDocument(cred.user, {
        fullName: 'Guest User',
        providerOverride: 'anonymous',
      });
      pushToast('info', 'Signed in as Guest. Create an account anytime to save records permanently.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      pushToast('success', 'Password reset link sent to your email.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      pushToast('success', 'Verification email resent. Check your inbox or spam folder.');
    } catch (err) {
      const msg = mapAuthError(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const checkEmailVerified = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      await syncUserDocument(auth.currentUser);
      pushToast('success', 'Email verified successfully!');
      return true;
    }
    pushToast('info', 'Email is not verified yet. Please click the link sent to your inbox.');
    return false;
  };

  const saveHealthOnboarding = async (data: HealthOnboardingProfile) => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const hpPath = `users/${uid}/healthProfile/details`;
    const userPath = `users/${uid}`;

    const cleanPayload: Record<string, unknown> = {
      userId: uid,
      skipped: Boolean(data.skipped),
      updatedAt: serverTimestamp(),
    };
    if (typeof data.heightCm === 'number' && data.heightCm >= 30 && data.heightCm <= 300) {
      cleanPayload.heightCm = data.heightCm;
    }
    if (typeof data.weightKg === 'number' && data.weightKg >= 1 && data.weightKg <= 500) {
      cleanPayload.weightKg = data.weightKg;
    }
    if (typeof data.age === 'number' && data.age >= 0 && data.age <= 130) {
      cleanPayload.age = data.age;
    }
    if (data.bloodGroup) cleanPayload.bloodGroup = sanitizeStr(data.bloodGroup, 10);
    if (data.emergencyContact) cleanPayload.emergencyContact = sanitizeStr(data.emergencyContact, 150);
    if (data.allergies) cleanPayload.allergies = sanitizeStr(data.allergies, 500);
    if (data.medicalConditions) cleanPayload.medicalConditions = sanitizeStr(data.medicalConditions, 500);
    if (data.healthGoals) cleanPayload.healthGoals = sanitizeStr(data.healthGoals, 500);

    try {
      await setDoc(doc(db, 'users', uid, 'healthProfile', 'details'), cleanPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, hpPath);
    }

    try {
      await updateDoc(doc(db, 'users', uid), {
        profileSetupCompleted: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }

    setHealthProfile(data);
    setUserRecord((prev) => (prev ? { ...prev, profileSetupCompleted: true } : prev));
    pushToast('success', data.skipped ? 'Profile setup skipped — you can update anytime.' : 'Health profile saved.');
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userRecord,
        healthProfile,
        authReady,
        sessionExpiresAt,
        adminSession,
        isAdminAccount,
        setAdminSession,
        adminLogout,
        toasts,
        pushToast,
        dismissToast,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        loginWithApple,
        loginAsGuest,
        sendPasswordReset,
        resendVerificationEmail,
        checkEmailVerified,
        saveHealthOnboarding,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
