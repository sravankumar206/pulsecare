import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AnalyzedReport,
  ChatMessage,
  ChildGrowthRecord,
  ChildVaccination,
  FamilyProfile,
  FoodLogEntry,
  HabitItem,
  JournalEntry,
  LanguageCode,
  MedicationReminder,
  OfflineSyncItem,
  SleepLogEntry,
  WearableProvider,
} from '../types/health';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface HealthContextValue {
  profiles: FamilyProfile[];
  activeProfileId: string;
  activeProfile: FamilyProfile;
  setActiveProfileId: (id: string) => void;
  addProfile: (profile: Omit<FamilyProfile, 'id'>) => void;

  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  largeText: boolean;
  toggleLargeText: () => void;

  waterMl: number;
  addWater: (ml: number) => void;
  weatherMode: 'Cool' | 'Mild' | 'Hot' | 'Humid';
  setWeatherMode: (w: 'Cool' | 'Mild' | 'Hot' | 'Humid') => void;
  activityLevel: 'Sedentary' | 'Moderate' | 'High';
  setActivityLevel: (a: 'Sedentary' | 'Moderate' | 'High') => void;
  waterTargetMl: number;

  medications: MedicationReminder[];
  addMedication: (med: Omit<MedicationReminder, 'id'>) => void;
  toggleMedicationTaken: (id: string) => void;
  deleteMedication: (id: string) => void;

  habits: HabitItem[];
  toggleHabit: (id: string) => void;

  reports: AnalyzedReport[];
  addReport: (report: AnalyzedReport) => void;

  foodLogs: FoodLogEntry[];
  addFoodLog: (entry: FoodLogEntry) => void;

  wearables: WearableProvider[];
  toggleWearable: (id: WearableProvider['id']) => void;
  syncWearables: () => void;

  sleepLogs: SleepLogEntry[];
  addSleepLog: (log: Omit<SleepLogEntry, 'id'>) => void;

  journalEntries: JournalEntry[];
  addJournalEntry: (entry: Omit<JournalEntry, 'id'>) => void;

  chatHistory: ChatMessage[];
  addChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearChatHistory: () => void;

  vaccinations: ChildVaccination[];
  toggleVaccination: (id: string) => void;
  childGrowth: ChildGrowthRecord[];
  addChildGrowth: (rec: Omit<ChildGrowthRecord, 'id'>) => void;

  lastPeriodDate: string;
  setLastPeriodDate: (d: string) => void;
  cycleLength: number;
  setCycleLength: (len: number) => void;
  pregnancyWeek: number;
  setPregnancyWeek: (w: number) => void;

  isOnline: boolean;
  offlineQueue: OfflineSyncItem[];
  justSyncedMessage: string | null;

  healthScore: number;
  profileSummaryText: string;
}

const STORAGE_KEY = 'pulsecare_health_state_v1';

const DEFAULT_PROFILES: FamilyProfile[] = [
  {
    id: 'prof_self',
    name: 'Ananya Sharma',
    relation: 'Self',
    age: 32,
    gender: 'Female',
    bloodGroup: 'O+',
    avatarUrl: '/src/assets/images/avatar_primary_adult_1795884985126.jpg',
    emergencyContactName: 'Vikram Sharma',
    emergencyContactPhone: '+91 98765 43210',
    conditions: ['Mild Vitamin D Insufficiency'],
    allergies: ['Penicillin'],
    careMode: 'womens',
  },
  {
    id: 'prof_senior',
    name: 'Rajesh Sharma',
    relation: 'Parent',
    age: 68,
    gender: 'Male',
    bloodGroup: 'B+',
    avatarUrl: '/src/assets/images/avatar_senior_parent_1795884985587.jpg',
    emergencyContactName: 'Ananya Sharma',
    emergencyContactPhone: '+91 98111 22334',
    conditions: ['Stage 1 Hypertension', 'Type 2 Diabetes (Controlled)'],
    allergies: ['Sulfa drugs'],
    careMode: 'senior',
  },
  {
    id: 'prof_child',
    name: 'Aarav Sharma',
    relation: 'Child',
    age: 7,
    gender: 'Male',
    bloodGroup: 'O+',
    avatarUrl: '/src/assets/images/avatar_child_profile_1795884986042.jpg',
    emergencyContactName: 'Ananya Sharma',
    emergencyContactPhone: '+91 98111 22334',
    conditions: ['Seasonal Allergic Rhinitis'],
    allergies: ['Dust mites'],
    careMode: 'child',
  },
];

const DEFAULT_MEDS: MedicationReminder[] = [
  {
    id: 'med_1',
    profileId: 'prof_self',
    name: 'Vitamin D3 (Cholecalciferol)',
    dosage: '2000 IU',
    frequency: 'Once daily',
    timing: 'After breakfast',
    times: ['08:30'],
    takenToday: true,
    adherenceRate: 96,
    category: 'Medicine',
  },
  {
    id: 'med_2',
    profileId: 'prof_self',
    name: 'Omega-3 Fish Oil',
    dosage: '1000 mg',
    frequency: 'Once daily',
    timing: 'With dinner',
    times: ['20:00'],
    takenToday: false,
    adherenceRate: 88,
    category: 'Medicine',
  },
  {
    id: 'med_3',
    profileId: 'prof_self',
    name: 'Annual Lipid & HbA1c Checkup',
    dosage: 'Fasting Lab',
    frequency: 'Scheduled',
    timing: 'Morning fasting',
    times: ['07:30'],
    takenToday: false,
    adherenceRate: 100,
    category: 'Checkup',
  },
  {
    id: 'med_4',
    profileId: 'prof_senior',
    name: 'Amlodipine',
    dosage: '5 mg',
    frequency: 'Once daily',
    timing: 'Morning after breakfast',
    times: ['08:00'],
    takenToday: true,
    adherenceRate: 94,
    category: 'Medicine',
  },
  {
    id: 'med_5',
    profileId: 'prof_senior',
    name: 'Metformin XR',
    dosage: '500 mg',
    frequency: 'Once daily',
    timing: 'After dinner',
    times: ['20:30'],
    takenToday: false,
    adherenceRate: 91,
    category: 'Medicine',
  },
  {
    id: 'med_6',
    profileId: 'prof_child',
    name: 'Cetirizine Syrup',
    dosage: '5 ml',
    frequency: 'At bedtime if needed',
    timing: 'After dinner',
    times: ['20:00'],
    takenToday: false,
    adherenceRate: 90,
    category: 'Medicine',
  },
];

const DEFAULT_HABITS: HabitItem[] = [
  { id: 'hab_1', key: 'sleep', label: 'Sleep 7.5+ hrs', target: '7.5 hrs', completedToday: true, streakDays: 9 },
  { id: 'hab_2', key: 'water', label: 'Hydration Goal', target: '2.5 L', completedToday: false, streakDays: 6 },
  { id: 'hab_3', key: 'walking', label: 'Daily Walking', target: '8,000 steps', completedToday: true, streakDays: 12 },
  { id: 'hab_4', key: 'workout', label: 'Mobility & Strength', target: '25 min', completedToday: false, streakDays: 4 },
  { id: 'hab_5', key: 'medicine', label: 'On-Time Medications', target: '100%', completedToday: true, streakDays: 14 },
  { id: 'hab_6', key: 'meditation', label: 'Mindful Breathing', target: '10 min', completedToday: false, streakDays: 5 },
];

const DEFAULT_WEARABLES: WearableProvider[] = [
  {
    id: 'apple_health',
    name: 'Apple Health',
    connected: true,
    lastSynced: 'Today, 08:40 AM',
    steps: 8420,
    heartRate: 71,
    sleepHours: 7.4,
    caloriesBurned: 412,
    bloodOxygen: 98,
    workoutMinutes: 34,
  },
  {
    id: 'google_fit',
    name: 'Google Fit',
    connected: true,
    lastSynced: 'Today, 08:30 AM',
    steps: 8190,
    heartRate: 72,
    sleepHours: 7.3,
    caloriesBurned: 398,
    bloodOxygen: 98,
    workoutMinutes: 30,
  },
  {
    id: 'fitbit',
    name: 'Fitbit',
    connected: false,
    lastSynced: null,
    steps: 0,
    heartRate: 0,
    sleepHours: 0,
    caloriesBurned: 0,
    bloodOxygen: 0,
    workoutMinutes: 0,
  },
  {
    id: 'garmin',
    name: 'Garmin',
    connected: false,
    lastSynced: null,
    steps: 0,
    heartRate: 0,
    sleepHours: 0,
    caloriesBurned: 0,
    bloodOxygen: 0,
    workoutMinutes: 0,
  },
  {
    id: 'samsung_health',
    name: 'Samsung Health',
    connected: false,
    lastSynced: null,
    steps: 0,
    heartRate: 0,
    sleepHours: 0,
    caloriesBurned: 0,
    bloodOxygen: 0,
    workoutMinutes: 0,
  },
];

const DEFAULT_SLEEP: SleepLogEntry[] = [
  { id: 'sl_1', date: 'Mon', bedtime: '23:10', wakeTime: '06:45', hours: 7.6, quality: 'Restful' },
  { id: 'sl_2', date: 'Tue', bedtime: '23:35', wakeTime: '06:50', hours: 7.2, quality: 'Fair' },
  { id: 'sl_3', date: 'Wed', bedtime: '00:20', wakeTime: '06:30', hours: 6.2, quality: 'Interrupted' },
  { id: 'sl_4', date: 'Thu', bedtime: '22:55', wakeTime: '06:40', hours: 7.8, quality: 'Restful' },
  { id: 'sl_5', date: 'Fri', bedtime: '23:15', wakeTime: '06:50', hours: 7.6, quality: 'Restful' },
];

const DEFAULT_VACCINES: ChildVaccination[] = [
  { id: 'vac_1', vaccine: 'DTaP / Polio / Hib Booster', ageDue: '18 Months', status: 'Completed', date: '2021-02-14' },
  { id: 'vac_2', vaccine: 'MMR Dose 2 & Varicella', ageDue: '4–6 Years', status: 'Completed', date: '2024-09-10' },
  { id: 'vac_3', vaccine: 'Annual Influenza Shot', ageDue: '7 Years', status: 'Due Soon' },
  { id: 'vac_4', vaccine: 'Tdap Booster', ageDue: '10–12 Years', status: 'Upcoming' },
];

const DEFAULT_GROWTH: ChildGrowthRecord[] = [
  { id: 'gr_1', date: '2026-06-15', heightCm: 119.5, weightKg: 22.1, tempC: 36.7 },
  { id: 'gr_2', date: '2026-09-20', heightCm: 121.2, weightKg: 22.8, tempC: 36.8 },
  { id: 'gr_3', date: '2026-11-22', heightCm: 122.0, weightKg: 23.2, tempC: 36.6 },
];

const HealthContext = createContext<HealthContextValue | null>(null);

export const HealthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();

  const saved = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const [profiles, setProfiles] = useState<FamilyProfile[]>(saved?.profiles ?? DEFAULT_PROFILES);
  const [activeProfileId, setActiveProfileId] = useState<string>(saved?.activeProfileId ?? 'prof_self');
  const [language, setLanguage] = useState<LanguageCode>(saved?.language ?? 'English');
  const [darkMode, setDarkMode] = useState<boolean>(saved?.darkMode ?? false);
  const [largeText, setLargeText] = useState<boolean>(saved?.largeText ?? false);

  const [waterMl, setWaterMl] = useState<number>(saved?.waterMl ?? 1500);
  const [weatherMode, setWeatherMode] = useState<'Cool' | 'Mild' | 'Hot' | 'Humid'>(saved?.weatherMode ?? 'Mild');
  const [activityLevel, setActivityLevel] = useState<'Sedentary' | 'Moderate' | 'High'>(saved?.activityLevel ?? 'Moderate');

  const [medications, setMedications] = useState<MedicationReminder[]>(saved?.medications ?? DEFAULT_MEDS);
  const [habits, setHabits] = useState<HabitItem[]>(saved?.habits ?? DEFAULT_HABITS);
  const [reports, setReports] = useState<AnalyzedReport[]>(saved?.reports ?? []);
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>(saved?.foodLogs ?? []);
  const [wearables, setWearables] = useState<WearableProvider[]>(saved?.wearables ?? DEFAULT_WEARABLES);
  const [sleepLogs, setSleepLogs] = useState<SleepLogEntry[]>(saved?.sleepLogs ?? DEFAULT_SLEEP);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(saved?.journalEntries ?? []);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(saved?.chatHistory ?? []);
  const [vaccinations, setVaccinations] = useState<ChildVaccination[]>(saved?.vaccinations ?? DEFAULT_VACCINES);
  const [childGrowth, setChildGrowth] = useState<ChildGrowthRecord[]>(saved?.childGrowth ?? DEFAULT_GROWTH);

  const [lastPeriodDate, setLastPeriodDate] = useState<string>(saved?.lastPeriodDate ?? '2026-11-12');
  const [cycleLength, setCycleLength] = useState<number>(saved?.cycleLength ?? 28);
  const [pregnancyWeek, setPregnancyWeek] = useState<number>(saved?.pregnancyWeek ?? 0);

  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncItem[]>(saved?.offlineQueue ?? []);
  const [justSyncedMessage, setJustSyncedMessage] = useState<string | null>(null);

  // Sync HTML classes for dark mode and large-text accessibility
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
  }, [largeText]);

  // Persist to localStorage for full offline access
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          profiles,
          activeProfileId,
          language,
          darkMode,
          largeText,
          waterMl,
          weatherMode,
          activityLevel,
          medications,
          habits,
          reports,
          foodLogs,
          wearables,
          sleepLogs,
          journalEntries,
          chatHistory,
          vaccinations,
          childGrowth,
          lastPeriodDate,
          cycleLength,
          pregnancyWeek,
          offlineQueue,
        })
      );
    } catch {
      // Ignore quota exceeded safely
    }
  }, [
    profiles,
    activeProfileId,
    language,
    darkMode,
    largeText,
    waterMl,
    weatherMode,
    activityLevel,
    medications,
    habits,
    reports,
    foodLogs,
    wearables,
    sleepLogs,
    journalEntries,
    chatHistory,
    vaccinations,
    childGrowth,
    lastPeriodDate,
    cycleLength,
    pregnancyWeek,
    offlineQueue,
  ]);

  // Auto-sync queued items when connectivity returns
  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      const count = offlineQueue.length;
      const timer = setTimeout(() => {
        setOfflineQueue([]);
        setJustSyncedMessage(`Synced ${count} offline record${count > 1 ? 's' : ''}`);
        setTimeout(() => setJustSyncedMessage(null), 4000);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isOnline, offlineQueue.length]);

  const queueIfOffline = (action: string) => {
    if (!isOnline) {
      setOfflineQueue((prev) => [
        ...prev,
        { id: `sync_${Date.now()}`, action, timestamp: new Date().toISOString() },
      ]);
    }
  };

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId]
  );

  const waterTargetMl = useMemo(() => {
    let base = 2200;
    if (weatherMode === 'Hot') base += 500;
    if (weatherMode === 'Humid') base += 350;
    if (weatherMode === 'Cool') base -= 150;
    if (activityLevel === 'Moderate') base += 300;
    if (activityLevel === 'High') base += 700;
    return base;
  }, [weatherMode, activityLevel]);

  const healthScore = useMemo(() => {
    const habitDone = habits.filter((h) => h.completedToday).length;
    const habitPart = Math.round((habitDone / Math.max(habits.length, 1)) * 30);
    const hydrationPart = Math.min(25, Math.round((waterMl / waterTargetMl) * 25));
    const profileMeds = medications.filter((m) => m.profileId === activeProfile.id);
    const medPart = profileMeds.length
      ? Math.round((profileMeds.filter((m) => m.takenToday).length / profileMeds.length) * 20)
      : 20;
    const avgSleep = sleepLogs.length
      ? sleepLogs.reduce((s, l) => s + l.hours, 0) / sleepLogs.length
      : 7.5;
    const sleepPart = Math.min(25, Math.round((avgSleep / 8) * 25));
    return Math.min(99, Math.max(45, habitPart + hydrationPart + medPart + sleepPart));
  }, [habits, waterMl, waterTargetMl, medications, activeProfile.id, sleepLogs]);

  const profileSummaryText = useMemo(() => {
    return `${activeProfile.name}, ${activeProfile.age}y ${activeProfile.gender}, Relation: ${activeProfile.relation}, Conditions: ${activeProfile.conditions.join(', ') || 'None'}, Allergies: ${activeProfile.allergies.join(', ') || 'None'}`;
  }, [activeProfile]);

  const addProfile = (p: Omit<FamilyProfile, 'id'>) => {
    const id = `prof_${Date.now()}`;
    setProfiles((prev) => [...prev, { ...p, id }]);
    setActiveProfileId(id);
    queueIfOffline('Added family profile');
  };

  const addWater = (ml: number) => {
    setWaterMl((prev) => Math.max(0, prev + ml));
    queueIfOffline('Logged hydration');
  };

  const addMedication = (med: Omit<MedicationReminder, 'id'>) => {
    setMedications((prev) => [{ ...med, id: `med_${Date.now()}` }, ...prev]);
    queueIfOffline('Added medication reminder');
  };

  const toggleMedicationTaken = (id: string) => {
    setMedications((prev) =>
      prev.map((m) => (m.id === id ? { ...m, takenToday: !m.takenToday } : m))
    );
    queueIfOffline('Updated medication status');
  };

  const deleteMedication = (id: string) => {
    setMedications((prev) => prev.filter((m) => m.id !== id));
    queueIfOffline('Removed medication reminder');
  };

  const toggleHabit = (id: string) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? {
              ...h,
              completedToday: !h.completedToday,
              streakDays: !h.completedToday ? h.streakDays + 1 : Math.max(0, h.streakDays - 1),
            }
          : h
      )
    );
    queueIfOffline('Updated habit');
  };

  const addReport = (report: AnalyzedReport) => {
    setReports((prev) => [report, ...prev]);
    queueIfOffline('Saved lab report');
  };

  const addFoodLog = (entry: FoodLogEntry) => {
    setFoodLogs((prev) => [entry, ...prev]);
    queueIfOffline('Saved meal log');
  };

  const toggleWearable = (id: WearableProvider['id']) => {
    setWearables((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const next = !w.connected;
        return {
          ...w,
          connected: next,
          lastSynced: next ? 'Just now' : null,
          steps: next ? w.steps || 7920 : 0,
          heartRate: next ? w.heartRate || 70 : 0,
          sleepHours: next ? w.sleepHours || 7.5 : 0,
          caloriesBurned: next ? w.caloriesBurned || 385 : 0,
          bloodOxygen: next ? w.bloodOxygen || 98 : 0,
          workoutMinutes: next ? w.workoutMinutes || 28 : 0,
        };
      })
    );
  };

  const syncWearables = () => {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setWearables((prev) =>
      prev.map((w) =>
        w.connected
          ? {
              ...w,
              lastSynced: `Today, ${nowStr}`,
              steps: w.steps + 145,
              caloriesBurned: w.caloriesBurned + 12,
            }
          : w
      )
    );
  };

  const addSleepLog = (log: Omit<SleepLogEntry, 'id'>) => {
    setSleepLogs((prev) => [...prev, { ...log, id: `sl_${Date.now()}` }]);
    queueIfOffline('Logged sleep');
  };

  const addJournalEntry = (entry: Omit<JournalEntry, 'id'>) => {
    setJournalEntries((prev) => [{ ...entry, id: `jr_${Date.now()}` }, ...prev]);
    queueIfOffline('Saved journal entry');
  };

  const addChatMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setChatHistory((prev) => [
      ...prev,
      {
        ...msg,
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const clearChatHistory = () => setChatHistory([]);

  const toggleVaccination = (id: string) => {
    setVaccinations((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              status: v.status === 'Completed' ? 'Due Soon' : 'Completed',
              date: v.status === 'Completed' ? undefined : new Date().toISOString().slice(0, 10),
            }
          : v
      )
    );
    queueIfOffline('Updated vaccination record');
  };

  const addChildGrowth = (rec: Omit<ChildGrowthRecord, 'id'>) => {
    setChildGrowth((prev) => [...prev, { ...rec, id: `gr_${Date.now()}` }]);
    queueIfOffline('Logged child growth measurement');
  };

  return (
    <HealthContext.Provider
      value={{
        profiles,
        activeProfileId,
        activeProfile,
        setActiveProfileId,
        addProfile,
        language,
        setLanguage,
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        largeText,
        toggleLargeText: () => setLargeText((l) => !l),
        waterMl,
        addWater,
        weatherMode,
        setWeatherMode,
        activityLevel,
        setActivityLevel,
        waterTargetMl,
        medications,
        addMedication,
        toggleMedicationTaken,
        deleteMedication,
        habits,
        toggleHabit,
        reports,
        addReport,
        foodLogs,
        addFoodLog,
        wearables,
        toggleWearable,
        syncWearables,
        sleepLogs,
        addSleepLog,
        journalEntries,
        addJournalEntry,
        chatHistory,
        addChatMessage,
        clearChatHistory,
        vaccinations,
        toggleVaccination,
        childGrowth,
        addChildGrowth,
        lastPeriodDate,
        setLastPeriodDate,
        cycleLength,
        setCycleLength,
        pregnancyWeek,
        setPregnancyWeek,
        isOnline,
        offlineQueue,
        justSyncedMessage,
        healthScore,
        profileSummaryText,
      }}
    >
      {children}
    </HealthContext.Provider>
  );
};

export function useHealth() {
  const ctx = useContext(HealthContext);
  if (!ctx) throw new Error('useHealth must be used inside HealthProvider');
  return ctx;
}
