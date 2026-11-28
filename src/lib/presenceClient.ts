import { auth } from './firebase';

export interface LiveSessionView {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  provider: string;
  loginTime: string;
  logoutTime?: string;
  lastActivity: string;
  device: 'Web' | 'Mobile' | 'Tablet';
  browser: string;
  operatingSystem: string;
  ipAddress: string;
  country: string;
  city: string;
  sessionStatus: 'Online' | 'Idle' | 'TimedOut' | 'Ended';
  durationSeconds: number;
}

export interface LivePresenceSnapshot {
  onlineCount: number;
  idleCount: number;
  totalTrackedSessions: number;
  sessions: LiveSessionView[];
  serverTime: string;
}

export function detectClientEnvironment(): {
  device: 'Web' | 'Mobile' | 'Tablet';
  browser: string;
  operatingSystem: string;
} {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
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

class PresenceSocketManager {
  private ws: WebSocket | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private lastUserInputAt = Date.now();
  private sessionId = '';
  private adminToken: string | null = null;
  private onPresenceCallbacks = new Set<(snap: LivePresenceSnapshot) => void>();
  private onNotificationCallback: ((n: { title: string; message: string; type: string }) => void) | null = null;
  private onForceLogoutCallback: ((reason: string) => void) | null = null;
  private listenersAttached = false;

  private markActivity = () => {
    this.lastUserInputAt = Date.now();
  };

  private attachActivityListeners() {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;
    ['mousemove', 'keydown', 'click', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, this.markActivity, { passive: true });
    });
  }

  public setCallbacks(opts: {
    onNotification?: (n: { title: string; message: string; type: string }) => void;
    onForceLogout?: (reason: string) => void;
  }) {
    if (opts.onNotification) this.onNotificationCallback = opts.onNotification;
    if (opts.onForceLogout) this.onForceLogoutCallback = opts.onForceLogout;
  }

  public subscribeAdminStream(
    adminToken: string,
    cb: (snap: LivePresenceSnapshot) => void
  ): () => void {
    this.adminToken = adminToken;
    this.onPresenceCallbacks.add(cb);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'subscribe_admin', adminToken }));
    }
    return () => {
      this.onPresenceCallbacks.delete(cb);
    };
  }

  public clearAdminSubscription() {
    this.adminToken = null;
    this.onPresenceCallbacks.clear();
  }

  public async connect(sessionId: string, displayName: string): Promise<void> {
    if (typeof window === 'undefined' || !auth.currentUser) return;
    this.attachActivityListeners();
    this.sessionId = sessionId;

    const token = await auth.currentUser.getIdToken();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/presence?token=${encodeURIComponent(token)}&sessionId=${encodeURIComponent(sessionId)}&name=${encodeURIComponent(displayName)}`;

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      if (this.adminToken) {
        socket.send(JSON.stringify({ type: 'subscribe_admin', adminToken: this.adminToken }));
      }
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as {
          type?: string;
          notification?: { title: string; message: string; type: string };
          reason?: string;
        } & Partial<LivePresenceSnapshot>;

        if (msg.type === 'presence_snapshot' && Array.isArray(msg.sessions)) {
          const snap: LivePresenceSnapshot = {
            onlineCount: msg.onlineCount ?? 0,
            idleCount: msg.idleCount ?? 0,
            totalTrackedSessions: msg.totalTrackedSessions ?? msg.sessions.length,
            sessions: msg.sessions,
            serverTime: msg.serverTime || new Date().toISOString(),
          };
          for (const cb of this.onPresenceCallbacks) {
            cb(snap);
          }
        } else if (msg.type === 'admin_notification' && msg.notification) {
          this.onNotificationCallback?.(msg.notification);
        } else if (msg.type === 'session_timeout') {
          this.onForceLogoutCallback?.('Your session timed out due to inactivity.');
        } else if (msg.type === 'account_enforced') {
          this.onForceLogoutCallback?.(
            msg.reason === 'deleted'
              ? 'Your account was removed by an administrator.'
              : 'Your account has been disabled by an administrator.'
          );
        }
      } catch {
        // Ignore malformed frames
      }
    };

    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const isActive =
          typeof document !== 'undefined' &&
          document.visibilityState === 'visible' &&
          Date.now() - this.lastUserInputAt < 90_000;
        this.ws.send(JSON.stringify({ type: 'heartbeat', active: isActive }));
      }
    }, 15_000);
  }

  public disconnect() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'logout', sessionId: this.sessionId }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

export const presenceSocket = new PresenceSocketManager();
