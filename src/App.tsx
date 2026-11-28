import React, { useEffect, useState } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  Apple,
  FileBarChart,
  Globe,
  LayoutDashboard,
  LogOut,
  MessageCircleHeart,
  Mic,
  Moon,
  Shield,
  Siren,
  Stethoscope,
  Sun,
  Type as TypeIcon,
  Users,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HealthProvider, useHealth } from './context/HealthContext';
import type { NavSection } from './types/health';
import { SUPPORTED_LANGUAGES, t } from './utils/i18n';
import { OverviewView } from './components/views/OverviewView';
import { ClinicalScansView } from './components/views/ClinicalScansView';
import { NutritionFitnessView } from './components/views/NutritionFitnessView';
import { SleepMindView } from './components/views/SleepMindView';
import { InsightsReportsView } from './components/views/InsightsReportsView';
import { FamilyCareView } from './components/views/FamilyCareView';
import { AssistantView } from './components/views/AssistantView';
import { EmergencyModal } from './components/common/EmergencyModal';
import { PWAInstallButton } from './components/common/PWAInstallButton';
import {
  AuthSkeletonLoader,
  ErrorBoundary,
  ToastStack,
} from './components/common/AuthFeedback';
import { AuthFlowScreens } from './components/auth/AuthFlowScreens';
import { ProfileSetupScreen } from './components/auth/ProfileSetupScreen';
import { AdminLoginScreen } from './components/admin/AdminLoginScreen';
import { AdminDashboard } from './components/admin/AdminDashboard';

const PulseCareShell: React.FC<{ onOpenAdmin: () => void }> = ({ onOpenAdmin }) => {
  const { userRecord, firebaseUser, isAdminAccount, logout } = useAuth();
  const {
    profiles,
    activeProfile,
    setActiveProfileId,
    language,
    setLanguage,
    darkMode,
    toggleDarkMode,
    largeText,
    toggleLargeText,
    isOnline,
    justSyncedMessage,
  } = useHealth();

  const [section, setSection] = useState<NavSection>('overview');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const labels = t(language);

  const navItems: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: labels.overview, icon: LayoutDashboard },
    { id: 'clinical', label: labels.clinical, icon: Stethoscope },
    { id: 'nutrition_fitness', label: labels.nutritionFitness, icon: Apple },
    { id: 'sleep_mind', label: labels.sleepMind, icon: Moon },
    { id: 'insights_reports', label: labels.insightsReports, icon: FileBarChart },
    { id: 'family_care', label: labels.familyCare, icon: Users },
    { id: 'assistant', label: labels.assistant, icon: MessageCircleHeart },
  ];

  const currentNav = navItems.find((n) => n.id === section) ?? navItems[0];

  const accountAvatar = userRecord?.profilePhoto || activeProfile.avatarUrl;
  const accountName = userRecord?.fullName || activeProfile.name;
  const accountSub = firebaseUser?.isAnonymous
    ? 'Guest Session'
    : userRecord?.email || '';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2ECC71] to-[#00B8D9] text-white">
            <Activity className="h-5 w-5" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            AI Health Assistant
          </span>
        </div>

        {/* Authenticated User & Family Profile Selector */}
        <div className="border-b border-slate-200 p-4 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={accountAvatar}
                alt={accountName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {accountName}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {accountSub}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Family Profile View
            </label>
            <select
              value={activeProfile.id}
              onChange={(e) => setActiveProfileId(e.target.value)}
              aria-label="Select Family Profile"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.relation})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Primary Sidebar Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Accessibility & Language Controls */}
        <div className="space-y-2.5 border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-500 shrink-0" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as typeof language)}
              aria-label="Select Language"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel} ({l.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={toggleLargeText}
              className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors ${
                largeText
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-200'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <TypeIcon className="h-3.5 w-3.5" />
              {labels.largeText}
            </button>
          </div>

          {isAdminAccount && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00B8D9]/40 bg-cyan-50/70 py-2 text-xs font-bold text-slate-900 hover:bg-cyan-100/70 dark:border-cyan-800 dark:bg-cyan-950/30 dark:text-cyan-200 transition-colors"
            >
              <Shield className="h-3.5 w-3.5 text-[#00B8D9]" />
              Admin Console
            </button>
          )}

          <button
            type="button"
            onClick={() => setEmergencyOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700 transition-colors"
          >
            <Siren className="h-4 w-4" />
            {labels.emergencySos}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex flex-1 flex-col lg:pl-64 pb-20 lg:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white lg:hidden whitespace-nowrap shrink-0">
              AI Health
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-slate-900 dark:text-white truncate">
              {currentNav.label}
            </span>
            <span className="hidden sm:inline text-xs text-slate-400" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate">
              {activeProfile.name}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 lg:hidden">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as typeof language)}
                aria-label="Language"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle Theme"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign Out"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setSection('assistant')}
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              {labels.voiceAssistant}
            </button>

            {isAdminAccount && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="flex items-center gap-1.5 rounded-lg border border-[#00B8D9]/40 bg-cyan-50/70 px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-cyan-100/70 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-200 lg:hidden whitespace-nowrap shrink-0"
              >
                <Shield className="h-3.5 w-3.5 text-[#00B8D9]" />
                Admin
              </button>
            )}

            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 lg:hidden"
            >
              <Siren className="h-3.5 w-3.5" />
              SOS
            </button>
          </div>
        </header>

        {/* Offline & Sync Banners */}
        {!isOnline && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 lg:px-8">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{labels.offlineBanner}</span>
          </div>
        )}
        {isOnline && justSyncedMessage && (
          <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 lg:px-8">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{justSyncedMessage}</span>
          </div>
        )}

        {/* Mobile Profile & Section Switcher Strip */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <div className="flex items-center gap-2">
            <img
              src={activeProfile.avatarUrl}
              alt={activeProfile.name}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full object-cover"
            />
            <select
              value={activeProfile.id}
              onChange={(e) => setActiveProfileId(e.target.value)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSection('sleep_mind')}
              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium dark:border-slate-700 whitespace-nowrap"
            >
              Sleep & Mind
            </button>
            <button
              type="button"
              onClick={() => setSection('insights_reports')}
              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium dark:border-slate-700 whitespace-nowrap"
            >
              Reports
            </button>
          </div>
        </div>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {section === 'overview' && <OverviewView onNavigate={setSection} />}
              {section === 'clinical' && (
                <ClinicalScansView onTriggerEmergency={() => setEmergencyOpen(true)} />
              )}
              {section === 'nutrition_fitness' && <NutritionFitnessView />}
              {section === 'sleep_mind' && <SleepMindView />}
              {section === 'insights_reports' && <InsightsReportsView />}
              {section === 'family_care' && (
                <FamilyCareView onTriggerEmergency={() => setEmergencyOpen(true)} />
              )}
              {section === 'assistant' && <AssistantView />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        {[
          { id: 'overview', label: 'Home', icon: LayoutDashboard },
          { id: 'clinical', label: 'Scans', icon: Stethoscope },
          { id: 'nutrition_fitness', label: 'Fit', icon: Apple },
          { id: 'family_care', label: 'Family', icon: Users },
          { id: 'assistant', label: 'AI Chat', icon: MessageCircleHeart },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id as NavSection)}
              className={`flex min-h-[44px] flex-col items-center justify-center ${
                active
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="mt-1 text-[10px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <EmergencyModal open={emergencyOpen} onClose={() => setEmergencyOpen(false)} />
    </div>
  );
};

const ProtectedAppGate: React.FC = () => {
  const {
    firebaseUser,
    userRecord,
    authReady,
    adminSession,
    isAdminAccount,
    toasts,
    dismissToast,
  } = useAuth();

  const [adminMode, setAdminMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.hash.includes('admin') ||
      new URLSearchParams(window.location.search).get('admin') === '1'
    );
  });

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash.includes('admin')) {
        setAdminMode(true);
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  let content: React.ReactNode;
  if (!authReady) {
    content = <AuthSkeletonLoader />;
  } else if (adminMode) {
    if (firebaseUser && isAdminAccount && adminSession?.token) {
      content = <AdminDashboard onBackToUserApp={() => setAdminMode(false)} />;
    } else {
      content = <AdminLoginScreen onBackToApp={() => setAdminMode(false)} />;
    }
  } else if (!firebaseUser) {
    content = <AuthFlowScreens initialScreen="splash" onOpenAdmin={() => setAdminMode(true)} />;
  } else if (
    !firebaseUser.isAnonymous &&
    userRecord?.provider === 'password' &&
    !firebaseUser.emailVerified
  ) {
    content = <AuthFlowScreens initialScreen="verify" onOpenAdmin={() => setAdminMode(true)} />;
  } else if (userRecord && !userRecord.profileSetupCompleted) {
    content = <ProfileSetupScreen />;
  } else {
    content = <PulseCareShell onOpenAdmin={() => setAdminMode(true)} />;
  }

  return (
    <>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      {content}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <HealthProvider>
            <ProtectedAppGate />
          </HealthProvider>
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
