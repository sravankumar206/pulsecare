import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Radio,
  Search,
  Shield,
  ShieldAlert,
  Smartphone,
  Sun,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useAuth, type UserRole } from '../../context/AuthContext';
import { useHealth } from '../../context/HealthContext';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { apiFetch } from '../../lib/apiClient';
import { presenceSocket, type LivePresenceSnapshot } from '../../lib/presenceClient';
import {
  AdminAnalyticsCharts,
  type AdminUserDoc,
  type SessionDoc,
} from './AdminAnalyticsCharts';

type AdminTab = 'overview' | 'live' | 'users' | 'security';

interface AuditRow {
  id: string;
  adminId: string;
  adminEmail: string;
  adminRole: string;
  action: string;
  targetUserId?: string;
  details: string;
  encryptedPayload?: string;
  createdAtIso: string;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  return 0;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminDashboard: React.FC<{ onBackToUserApp: () => void }> = ({
  onBackToUserApp,
}) => {
  const { adminSession, adminLogout, pushToast, firebaseUser } = useAuth();
  const { darkMode, toggleDarkMode } = useHealth();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<AdminUserDoc[]>([]);
  const [firestoreSessions, setFirestoreSessions] = useState<SessionDoc[]>([]);
  const [wsPresence, setWsPresence] = useState<LivePresenceSnapshot | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [tickNow, setTickNow] = useState(Date.now());

  // User filters
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [verifiedFilter, setVerifiedFilter] = useState<string>('all');

  // Modals
  const [viewedUser, setViewedUser] = useState<AdminUserDoc | null>(null);
  const [editedUser, setEditedUser] = useState<AdminUserDoc | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('User');
  const [editPremium, setEditPremium] = useState(false);
  const [editVerified, setEditVerified] = useState(false);

  const [notifyTarget, setNotifyTarget] = useState<AdminUserDoc | null>(null);
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifyType, setNotifyType] = useState<'info' | 'warning' | 'security'>('info');

  const [deleteTarget, setDeleteTarget] = useState<AdminUserDoc | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const isModerator = adminSession?.role === 'Moderator';
  const canManageRolesOrDelete =
    adminSession?.role === 'Super Admin' || adminSession?.role === 'Admin';

  // Live 1-second timer for real-time session duration display
  useEffect(() => {
    const timer = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Subscribe to WebSocket real-time presence + initial HTTP fetch
  useEffect(() => {
    if (!adminSession?.token) return;
    let active = true;

    apiFetch('/api/admin/presence', {
      headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((snap: LivePresenceSnapshot | null) => {
        if (active && snap && Array.isArray(snap.sessions)) {
          setWsPresence(snap);
        }
      })
      .catch(() => null);

    const unsubWs = presenceSocket.subscribeAdminStream(adminSession.token, (snap) => {
      if (active) setWsPresence(snap);
    });

    return () => {
      active = false;
      unsubWs();
    };
  }, [adminSession]);

  // Firestore real-time listeners (users, sessions, auditLogs)
  useEffect(() => {
    const usersQ = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsubUsers = onSnapshot(
      usersQ,
      (snap) => {
        const rows: AdminUserDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            fullName: String(data.fullName || 'Health Member'),
            email: String(data.email || ''),
            phone: data.phone ? String(data.phone) : undefined,
            profilePhoto: data.profilePhoto ? String(data.profilePhoto) : undefined,
            provider: (data.provider as AdminUserDoc['provider']) || 'password',
            emailVerified: Boolean(data.emailVerified),
            profileSetupCompleted: Boolean(data.profileSetupCompleted),
            isOnline: Boolean(data.isOnline),
            accountStatus: (data.accountStatus as 'Active' | 'Blocked') || 'Active',
            role: (data.role as UserRole) || 'User',
            isPremium: Boolean(data.isPremium),
            createdAtMs: toMillis(data.createdAt),
            lastLoginMs: toMillis(data.lastLogin) || toMillis(data.updatedAt),
            lastSeenMs: toMillis(data.lastSeen) || toMillis(data.updatedAt),
          };
        });
        setUsers(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const sessQ = query(collection(db, 'sessions'), orderBy('lastActivity', 'desc'));
    const unsubSessions = onSnapshot(
      sessQ,
      (snap) => {
        const rows: SessionDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            userId: String(data.userId || ''),
            userName: String(data.userName || 'Member'),
            userEmail: String(data.userEmail || ''),
            loginTimeMs: toMillis(data.loginTime),
            lastActivityMs: toMillis(data.lastActivity),
            device: String(data.device || 'Web'),
            browser: String(data.browser || 'Unknown'),
            operatingSystem: String(data.operatingSystem || 'Unknown'),
            country: String(data.country || 'Detected Region'),
            city: String(data.city || 'Active Client'),
            sessionStatus: String(data.sessionStatus || 'Online'),
          };
        });
        setFirestoreSessions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sessions')
    );

    const auditQ = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'));
    const unsubAudit = onSnapshot(
      auditQ,
      (snap) => {
        const rows: AuditRow[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            adminId: String(data.adminId || ''),
            adminEmail: String(data.adminEmail || ''),
            adminRole: String(data.adminRole || 'Admin'),
            action: String(data.action || ''),
            targetUserId: data.targetUserId ? String(data.targetUserId) : undefined,
            details: String(data.details || ''),
            encryptedPayload: data.encryptedPayload ? String(data.encryptedPayload) : undefined,
            createdAtIso: toMillis(data.createdAt)
              ? new Date(toMillis(data.createdAt)).toISOString()
              : new Date().toISOString(),
          };
        });
        setAuditLogs(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubUsers();
      unsubSessions();
      unsubAudit();
    };
  }, []);

  // Merge live WebSocket presence with Firestore users for authoritative real-time online indicator
  const liveUserIds = useMemo(() => {
    const ids = new Set<string>();
    wsPresence?.sessions.forEach((s) => {
      if (s.sessionStatus === 'Online' || s.sessionStatus === 'Idle') {
        ids.add(s.userId);
      }
    });
    return ids;
  }, [wsPresence]);

  const enrichedUsers = useMemo(
    () =>
      users.map((u) => ({
        ...u,
        isOnline: liveUserIds.has(u.id) || (u.isOnline && tickNow - u.lastSeenMs < 150_000),
      })),
    [users, liveUserIds, tickNow]
  );

  // Compute all 12 real-time KPI metrics
  const stats = useMemo(() => {
    const startOfDay = new Date(tickNow);
    startOfDay.setHours(0, 0, 0, 0);
    const todayMs = startOfDay.getTime();
    const weekMs = tickNow - 7 * 86_400_000;
    const monthMs = tickNow - 30 * 86_400_000;

    const totalUsers = enrichedUsers.length;
    const activeToday = enrichedUsers.filter((u) => u.lastSeenMs >= todayMs).length;
    const currentlyOnline = Math.max(
      wsPresence?.onlineCount ?? 0,
      enrichedUsers.filter((u) => u.isOnline).length
    );
    const newToday = enrichedUsers.filter((u) => u.createdAtMs >= todayMs).length;
    const newWeek = enrichedUsers.filter((u) => u.createdAtMs >= weekMs).length;
    const newMonth = enrichedUsers.filter((u) => u.createdAtMs >= monthMs).length;
    const dau = activeToday;
    const mau = enrichedUsers.filter((u) => u.lastSeenMs >= monthMs).length;
    const guestUsers = enrichedUsers.filter((u) => u.provider === 'anonymous').length;
    const verifiedUsers = enrichedUsers.filter((u) => u.emailVerified).length;
    const unverifiedUsers = totalUsers - verifiedUsers;
    const premiumUsers = enrichedUsers.filter((u) => u.isPremium).length;

    return {
      totalUsers,
      activeToday,
      currentlyOnline,
      newToday,
      newWeek,
      newMonth,
      dau,
      mau,
      guestUsers,
      verifiedUsers,
      unverifiedUsers,
      premiumUsers,
    };
  }, [enrichedUsers, wsPresence, tickNow]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedUsers.filter((u) => {
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.phone || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (providerFilter !== 'all' && u.provider !== providerFilter) return false;
      if (statusFilter === 'online' && !u.isOnline) return false;
      if (statusFilter === 'offline' && u.isOnline) return false;
      if (statusFilter === 'blocked' && u.accountStatus !== 'Blocked') return false;
      if (statusFilter === 'active' && u.accountStatus !== 'Active') return false;
      if (verifiedFilter === 'verified' && !u.emailVerified) return false;
      if (verifiedFilter === 'unverified' && u.emailVerified) return false;
      return true;
    });
  }, [enrichedUsers, searchQuery, providerFilter, statusFilter, verifiedFilter]);

  const writeAudit = async (
    action: string,
    details: string,
    targetUserId?: string,
    sensitiveContext?: string
  ) => {
    if (!adminSession || !firebaseUser) return;
    let encryptedPayload: string | undefined;
    try {
      const resp = await apiFetch('/api/admin/audit-logs', {
        method: 'POST',
        headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
        body: JSON.stringify({ action, targetUserId, details, sensitiveContext }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { encryptedPayload?: string };
        encryptedPayload = json.encryptedPayload;
      }
    } catch {
      // ignore non-fatal server log failure
    }

    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'auditLogs', logId), {
        id: logId,
        adminId: firebaseUser.uid,
        adminEmail: adminSession.email,
        adminRole: adminSession.role,
        action: action.slice(0, 80),
        ...(targetUserId ? { targetUserId } : {}),
        details: details.slice(0, 500),
        ...(encryptedPayload ? { encryptedPayload } : {}),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
    }
  };

  const handleToggleAccountStatus = async (user: AdminUserDoc) => {
    if (!adminSession) return;
    const nextStatus = user.accountStatus === 'Active' ? 'Blocked' : 'Active';
    setActionBusy(true);
    try {
      await apiFetch('/api/admin/user-enforcement', {
        method: 'POST',
        headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
        body: JSON.stringify({
          userId: user.id,
          action: nextStatus === 'Blocked' ? 'BLOCK_USER' : 'UNBLOCK_USER',
          details: `Changed account status to ${nextStatus} for ${user.email || user.fullName}`,
        }),
      });
      await updateDoc(doc(db, 'users', user.id), {
        accountStatus: nextStatus,
        ...(nextStatus === 'Blocked' ? { isOnline: false } : {}),
        updatedAt: serverTimestamp(),
      });
      await writeAudit(
        nextStatus === 'Blocked' ? 'ACCOUNT_BLOCKED' : 'ACCOUNT_ENABLED',
        `${nextStatus} user ${user.email || user.id}`,
        user.id,
        `status=${nextStatus};email=${user.email}`
      );
      pushToast('success', `Account ${nextStatus === 'Blocked' ? 'blocked' : 'enabled'} for ${user.fullName}.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editedUser || !adminSession) return;
    setActionBusy(true);
    try {
      const updatePayload: Record<string, unknown> = {
        fullName: editName.trim().slice(0, 120) || editedUser.fullName,
        emailVerified: editVerified,
        isPremium: editPremium,
        updatedAt: serverTimestamp(),
      };
      if (editPhone.trim()) updatePayload.phone = editPhone.trim().slice(0, 30);
      if (canManageRolesOrDelete) {
        updatePayload.role = editRole;
      }

      await updateDoc(doc(db, 'users', editedUser.id), updatePayload);

      if (canManageRolesOrDelete && ['Super Admin', 'Admin', 'Moderator'].includes(editRole)) {
        await setDoc(
          doc(db, 'admins', editedUser.id),
          {
            id: editedUser.id,
            email: editedUser.email || 'admin@pulsecare.app',
            fullName: editName.trim().slice(0, 120) || editedUser.fullName,
            role: editRole,
            active: true,
            twoFactorEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      await writeAudit(
        'EDIT_USER',
        `Updated profile/settings for ${editedUser.email || editedUser.id} (Role: ${editRole})`,
        editedUser.id
      );
      pushToast('success', `Saved changes for ${editName || editedUser.fullName}.`);
      setEditedUser(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save user updates.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget || !adminSession || !canManageRolesOrDelete) return;
    setActionBusy(true);
    try {
      await apiFetch('/api/admin/user-enforcement', {
        method: 'POST',
        headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
        body: JSON.stringify({
          userId: deleteTarget.id,
          action: 'DELETE_USER',
          details: `Deleted account ${deleteTarget.email || deleteTarget.id}`,
        }),
      });
      await deleteDoc(doc(db, 'users', deleteTarget.id));
      await writeAudit(
        'DELETE_USER',
        `Deleted user record ${deleteTarget.fullName} (${deleteTarget.email})`,
        deleteTarget.id
      );
      pushToast('success', `User ${deleteTarget.fullName} deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to delete user.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetUserPassword = async (user: AdminUserDoc) => {
    if (!user.email || user.provider !== 'password') {
      pushToast('info', 'Password reset emails apply only to Email/Password accounts.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, user.email);
      await writeAudit('RESET_PASSWORD_SENT', `Dispatched password reset email to ${user.email}`, user.id);
      pushToast('success', `Password reset link sent to ${user.email}.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyTarget || !adminSession || !notifyTitle.trim() || !notifyMessage.trim()) return;
    setActionBusy(true);
    try {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: notifyTarget.id,
        title: notifyTitle.trim().slice(0, 140),
        message: notifyMessage.trim().slice(0, 600),
        type: notifyType,
        sentBy: adminSession.email,
        read: false,
        createdAt: serverTimestamp(),
      });

      await apiFetch('/api/admin/notify', {
        method: 'POST',
        headers: { 'X-Admin-Token': `Bearer ${adminSession.token}` },
        body: JSON.stringify({
          userId: notifyTarget.id,
          title: notifyTitle.trim(),
          message: notifyMessage.trim(),
          type: notifyType,
        }),
      });

      await writeAudit(
        'SEND_NOTIFICATION',
        `Sent ${notifyType} notification "${notifyTitle.trim()}" to ${notifyTarget.fullName}`,
        notifyTarget.id
      );
      pushToast('success', `Notification sent to ${notifyTarget.fullName}.`);
      setNotifyTarget(null);
      setNotifyTitle('');
      setNotifyMessage('');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to dispatch notification.');
    } finally {
      setActionBusy(false);
    }
  };

  const exportUsersCsv = () => {
    const header = [
      'ID',
      'Full Name',
      'Email',
      'Phone',
      'Provider',
      'Role',
      'Account Status',
      'Email Verified',
      'Online',
      'Premium',
      'Created At',
      'Last Login',
    ];
    const escapeCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredUsers.map((u) => [
      u.id,
      u.fullName,
      u.email,
      u.phone || '',
      u.provider,
      u.role,
      u.accountStatus,
      u.emailVerified ? 'Yes' : 'No',
      u.isOnline ? 'Online' : 'Offline',
      u.isPremium ? 'Yes' : 'No',
      u.createdAtMs ? new Date(u.createdAtMs).toISOString() : '',
      u.lastLoginMs ? new Date(u.lastLoginMs).toISOString() : '',
    ]);
    const csvContent = [header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pulsecare-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    void writeAudit('EXPORT_CSV', `Exported ${filteredUsers.length} user records to CSV`);
    pushToast('success', `Exported ${filteredUsers.length} users to CSV.`);
  };

  const exportUsersPdf = () => {
    const pdf = new jsPDF({ orientation: 'landscape' });
    pdf.setFontSize(16);
    pdf.text('AI Health Assistant — Admin Users & Security Report', 14, 18);
    pdf.setFontSize(10);
    pdf.text(
      `Generated: ${new Date().toLocaleString()} | Admin: ${adminSession?.email || ''} (${adminSession?.role || ''}) | Total: ${filteredUsers.length}`,
      14,
      26
    );

    let y = 36;
    pdf.setFontSize(9);
    pdf.text('Name', 14, y);
    pdf.text('Email', 68, y);
    pdf.text('Provider', 136, y);
    pdf.text('Role', 172, y);
    pdf.text('Status', 206, y);
    pdf.text('Verified', 234, y);
    pdf.text('Last Login', 256, y);
    y += 5;

    filteredUsers.slice(0, 32).forEach((u) => {
      if (y > 192) {
        pdf.addPage();
        y = 18;
      }
      pdf.text(u.fullName.slice(0, 24), 14, y);
      pdf.text((u.email || 'Guest').slice(0, 32), 68, y);
      pdf.text(u.provider, 136, y);
      pdf.text(u.role, 172, y);
      pdf.text(`${u.accountStatus} / ${u.isOnline ? 'Online' : 'Offline'}`, 206, y);
      pdf.text(u.emailVerified ? 'Yes' : 'No', 234, y);
      pdf.text(formatDateTime(u.lastLoginMs), 256, y);
      y += 6;
    });

    pdf.save(`pulsecare-admin-report-${new Date().toISOString().slice(0, 10)}.pdf`);
    void writeAudit('EXPORT_PDF', `Exported ${filteredUsers.length} user records to PDF`);
    pushToast('success', 'PDF user report downloaded.');
  };

  const statCards = [
    { label: 'Total Registered Users', value: stats.totalUsers, tone: 'text-slate-900 dark:text-white' },
    { label: 'Active Users Today', value: stats.activeToday, tone: 'text-[#2ECC71]' },
    { label: 'Currently Online', value: stats.currentlyOnline, tone: 'text-[#00B8D9]' },
    { label: 'New Users Today', value: stats.newToday, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'New Users This Week', value: stats.newWeek, tone: 'text-sky-600 dark:text-sky-400' },
    { label: 'New Users This Month', value: stats.newMonth, tone: 'text-indigo-600 dark:text-indigo-400' },
    { label: 'Daily Active (DAU)', value: stats.dau, tone: 'text-[#2ECC71]' },
    { label: 'Monthly Active (MAU)', value: stats.mau, tone: 'text-[#00B8D9]' },
    { label: 'Guest Users', value: stats.guestUsers, tone: 'text-amber-600 dark:text-amber-400' },
    { label: 'Verified Users', value: stats.verifiedUsers, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Unverified Users', value: stats.unverifiedUsers, tone: 'text-rose-600 dark:text-rose-400' },
    { label: 'Premium Users', value: stats.premiumUsers, tone: 'text-violet-600 dark:text-violet-400' },
  ];

  const liveSessionsToDisplay = wsPresence?.sessions || [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0F172A] dark:text-slate-100">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2ECC71] to-[#00B8D9] text-white shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                AI Health Assistant — Admin Console
              </h1>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {adminSession?.role} · {adminSession?.email} · 2FA Verified JWT
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToUserApp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">User App</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => void adminLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock Admin</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {[
            { id: 'overview' as AdminTab, label: 'Overview & Analytics', icon: BarChart3 },
            { id: 'live' as AdminTab, label: `Live Tracking (${wsPresence?.onlineCount ?? stats.currentlyOnline})`, icon: Radio },
            { id: 'users' as AdminTab, label: `User Management (${stats.totalUsers})`, icon: Users },
            { id: 'security' as AdminTab, label: 'Security & Audit Logs', icon: Lock },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#2ECC71] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 space-y-6">
        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {tab === 'overview' && (
          <>
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Real-Time Platform Metrics
                </h2>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  Synced {new Date(tickNow).toLocaleTimeString()}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {statCards.map((card) => (
                  <div
                    key={card.label}
                    className="rounded-[18px] border border-slate-200/80 bg-white/85 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {card.label}
                    </p>
                    <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${card.tone}`}>
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Growth, Retention & Device Analytics
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('live')}
                  className="text-xs font-semibold text-[#00B8D9] hover:underline"
                >
                  Open Live Sessions →
                </button>
              </div>
              <AdminAnalyticsCharts users={enrichedUsers} sessions={firestoreSessions} />
            </section>
          </>
        )}

        {/* TAB 2: REAL-TIME USER TRACKING */}
        {tab === 'live' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Real-Time WebSocket Presence Stream
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live socket heartbeats · Auto-idle detection (2m) · Session timeout enforcement (15m)
                </p>
              </div>
              <div className="flex items-center gap-6 font-mono text-xs tabular-nums">
                <div>
                  <span className="text-slate-400">Online: </span>
                  <span className="font-bold text-[#2ECC71]">{wsPresence?.onlineCount ?? 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Idle: </span>
                  <span className="font-bold text-amber-500">{wsPresence?.idleCount ?? 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Tracked: </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {wsPresence?.totalTrackedSessions ?? 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[18px] border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Login Time</th>
                    <th className="px-4 py-3">Last Active</th>
                    <th className="px-4 py-3">Device / Browser / OS</th>
                    <th className="px-4 py-3">Region / IP</th>
                    <th className="px-4 py-3">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {liveSessionsToDisplay.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No active WebSocket sessions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    liveSessionsToDisplay.map((s) => {
                      const liveDurSec =
                        s.sessionStatus === 'Ended' || s.sessionStatus === 'TimedOut'
                          ? s.durationSeconds
                          : Math.max(0, Math.floor((tickNow - Date.parse(s.loginTime)) / 1000));
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-white">{s.userName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {s.userEmail || 'Guest'}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            <span
                              className={
                                s.sessionStatus === 'Online'
                                  ? 'text-[#2ECC71]'
                                  : s.sessionStatus === 'Idle'
                                  ? 'text-amber-500'
                                  : 'text-slate-400'
                              }
                            >
                              {s.sessionStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                            {formatDateTime(Date.parse(s.loginTime))}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                            {formatDateTime(Date.parse(s.lastActivity))}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                              {s.device === 'Mobile' ? (
                                <Smartphone className="h-3.5 w-3.5 text-[#00B8D9]" />
                              ) : (
                                <Monitor className="h-3.5 w-3.5 text-[#2ECC71]" />
                              )}
                              {s.device} · {s.browser} · {s.operatingSystem}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {s.city}, {s.country} ·{' '}
                            <span className="font-mono text-[11px]">{s.ipAddress}</span>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                            {formatDuration(liveDurSec)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: USER MANAGEMENT */}
        {tab === 'users' && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 rounded-[18px] border border-slate-200/80 bg-white/85 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, or phone..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#00B8D9] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <select
                  value={providerFilter}
                  onChange={(e) => setProviderFilter(e.target.value)}
                  aria-label="Filter by Login Provider"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="all">All Providers</option>
                  <option value="google.com">Google</option>
                  <option value="password">Email/Password</option>
                  <option value="apple.com">Apple</option>
                  <option value="anonymous">Guest</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by Status"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="all">All Statuses</option>
                  <option value="online">Online Now</option>
                  <option value="offline">Offline</option>
                  <option value="active">Account Active</option>
                  <option value="blocked">Account Blocked</option>
                </select>

                <select
                  value={verifiedFilter}
                  onChange={(e) => setVerifiedFilter(e.target.value)}
                  aria-label="Filter by Verification"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="all">All Verification</option>
                  <option value="verified">Email Verified</option>
                  <option value="unverified">Unverified</option>
                </select>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={exportUsersCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#2ECC71]" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={exportUsersPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2ECC71] to-[#00B8D9] px-3 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[18px] border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Provider · Role</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3">Presence</th>
                    <th className="px-4 py-3">Verified</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                        No users match your search and filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {u.profilePhoto ? (
                              <img
                                src={u.profilePhoto}
                                alt={u.fullName}
                                referrerPolicy="no-referrer"
                                className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2ECC71]/25 to-[#00B8D9]/25 font-bold text-slate-700 dark:text-slate-200">
                                {u.fullName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {u.fullName}
                                {u.isPremium ? ' · Premium' : ''}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {u.email || 'Guest Session'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {u.phone || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          <span className="font-medium">{u.provider}</span> ·{' '}
                          <span className="font-semibold text-[#00B8D9]">{u.role}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                          {formatDateTime(u.createdAtMs)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                          {formatDateTime(u.lastLoginMs)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          <span className={u.isOnline ? 'text-[#2ECC71]' : 'text-slate-400'}>
                            {u.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          <span className={u.emailVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                            {u.emailVerified ? 'Verified' : 'Unverified'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          <span className={u.accountStatus === 'Active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}>
                            {u.accountStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewedUser(u)}
                              title="View User"
                              aria-label={`View ${u.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditedUser(u);
                                setEditName(u.fullName);
                                setEditPhone(u.phone || '');
                                setEditRole(u.role);
                                setEditPremium(u.isPremium);
                                setEditVerified(u.emailVerified);
                              }}
                              title="Edit User"
                              aria-label={`Edit ${u.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#00B8D9] dark:hover:bg-slate-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy || u.id === firebaseUser?.uid}
                              onClick={() => void handleToggleAccountStatus(u)}
                              title={u.accountStatus === 'Active' ? 'Disable Account' : 'Enable Account'}
                              aria-label={u.accountStatus === 'Active' ? `Disable ${u.fullName}` : `Enable ${u.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600 disabled:opacity-40 dark:hover:bg-slate-800"
                            >
                              {u.accountStatus === 'Active' ? (
                                <UserX className="h-3.5 w-3.5" />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleResetUserPassword(u)}
                              title="Send Password Reset"
                              aria-label={`Reset Password for ${u.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifyTarget(u);
                                setNotifyTitle('');
                                setNotifyMessage('');
                                setNotifyType('info');
                              }}
                              title="Send Notification"
                              aria-label={`Notify ${u.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#2ECC71] dark:hover:bg-slate-800"
                            >
                              <Bell className="h-3.5 w-3.5" />
                            </button>
                            {canManageRolesOrDelete && (
                              <button
                                type="button"
                                disabled={u.id === firebaseUser?.uid}
                                onClick={() => setDeleteTarget(u)}
                                title="Delete Account"
                                aria-label={`Delete ${u.fullName}`}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: SECURITY & AUDIT LOGS */}
        {tab === 'security' && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-[18px] border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Super Admin
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Full RBAC authority: assign Admin/Moderator roles, delete accounts, manage exports, inspect encrypted logs.
                </p>
              </div>
              <div className="rounded-[18px] border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Admin
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Full user management, live tracking, account disable/delete, password resets, notifications, and exports.
                </p>
              </div>
              <div className="rounded-[18px] border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Moderator
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Read analytics & live sessions, suspend/enable abusive accounts, and send user alerts. Role editing and deletion blocked.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[18px] border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Immutable Admin Audit Trail (AES-256-GCM Protected)
                </h3>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {auditLogs.length} events
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Encrypted Envelope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Admin security actions will appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-500">
                          {formatDateTime(Date.parse(log.createdAtIso))}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {log.adminEmail}
                          </span>{' '}
                          · <span className="text-[#00B8D9]">{log.adminRole}</span>
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{log.details}</td>
                        <td className="px-4 py-3 font-mono text-[10px] text-slate-400">
                          {log.encryptedPayload ? `${log.encryptedPayload.slice(0, 26)}...` : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* VIEW USER MODAL */}
      {viewedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[20px] border border-white/40 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                User Account Details
              </h3>
              <button
                type="button"
                onClick={() => setViewedUser(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                <div>
                  <span className="text-slate-400">Full Name</span>
                  <p className="font-semibold text-slate-900 dark:text-white">{viewedUser.fullName}</p>
                </div>
                <div>
                  <span className="text-slate-400">Email</span>
                  <p className="font-semibold text-slate-900 dark:text-white">{viewedUser.email || 'Guest'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Provider</span>
                  <p className="font-semibold">{viewedUser.provider}</p>
                </div>
                <div>
                  <span className="text-slate-400">Role</span>
                  <p className="font-semibold text-[#00B8D9]">{viewedUser.role}</p>
                </div>
                <div>
                  <span className="text-slate-400">Account Status</span>
                  <p className="font-semibold">{viewedUser.accountStatus}</p>
                </div>
                <div>
                  <span className="text-slate-400">Presence</span>
                  <p className="font-semibold">{viewedUser.isOnline ? 'Online' : 'Offline'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Registered</span>
                  <p className="font-mono">{formatDateTime(viewedUser.createdAtMs)}</p>
                </div>
                <div>
                  <span className="text-slate-400">Last Login</span>
                  <p className="font-mono">{formatDateTime(viewedUser.lastLoginMs)}</p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-slate-400">UID: {viewedUser.id}</p>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEditUser}
            className="w-full max-w-md rounded-[20px] border border-white/40 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Edit User
              </h3>
              <button
                type="button"
                onClick={() => setEditedUser(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phone Number
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                RBAC Role {isModerator ? '(Locked for Moderators)' : ''}
              </label>
              <select
                value={editRole}
                disabled={!canManageRolesOrDelete}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="User">User</option>
                <option value="Moderator">Moderator</option>
                <option value="Admin">Admin</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editPremium}
                  onChange={(e) => setEditPremium(e.target.checked)}
                  className="h-4 w-4 accent-[#2ECC71]"
                />
                Premium Member
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editVerified}
                  onChange={(e) => setEditVerified(e.target.checked)}
                  className="h-4 w-4 accent-[#00B8D9]"
                />
                Email Verified
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditedUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-gradient-to-r from-[#2ECC71] to-[#00B8D9] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {actionBusy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SEND NOTIFICATION MODAL */}
      {notifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSendNotification}
            className="w-full max-w-md rounded-[20px] border border-white/40 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Send Notification
              </h3>
              <button
                type="button"
                onClick={() => setNotifyTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Recipient: <span className="font-semibold text-slate-800 dark:text-slate-200">{notifyTarget.fullName}</span> ({notifyTarget.email || 'Guest'})
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Alert Type
              </label>
              <select
                value={notifyType}
                onChange={(e) => setNotifyType(e.target.value as typeof notifyType)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="info">Information</option>
                <option value="warning">Account Warning</option>
                <option value="security">Security Alert</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Title
              </label>
              <input
                type="text"
                required
                value={notifyTitle}
                onChange={(e) => setNotifyTitle(e.target.value)}
                placeholder="e.g. Health Checkup Reminder"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Message
              </label>
              <textarea
                rows={3}
                required
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
                placeholder="Delivered via real-time WebSocket and persistent inbox..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotifyTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-gradient-to-r from-[#2ECC71] to-[#00B8D9] px-4 py-2 text-xs font-semibold text-white"
              >
                {actionBusy ? 'Sending...' : 'Send Live Alert'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[20px] border border-rose-200 bg-white p-6 shadow-2xl dark:border-rose-900/60 dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-2 text-rose-600">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-display text-base font-bold">Delete User Account</h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Are you sure you want to permanently remove{' '}
              <span className="font-bold text-slate-900 dark:text-white">{deleteTarget.fullName}</span> (
              {deleteTarget.email || deleteTarget.id})? Active sessions will be terminated immediately.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleConfirmDeleteUser()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {actionBusy ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
