export type LanguageCode =
  | 'English'
  | 'Hindi'
  | 'Telugu'
  | 'Tamil'
  | 'Kannada'
  | 'Malayalam'
  | 'Bengali'
  | 'Marathi';

export type NavSection =
  | 'overview'
  | 'clinical'
  | 'nutrition_fitness'
  | 'sleep_mind'
  | 'insights_reports'
  | 'family_care'
  | 'assistant';

export interface FamilyProfile {
  id: string;
  name: string;
  relation: 'Self' | 'Parent' | 'Child' | 'Partner';
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  bloodGroup: string;
  avatarUrl: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  conditions: string[];
  allergies: string[];
  careMode: 'adult' | 'senior' | 'child' | 'womens';
}

export interface MedicationReminder {
  id: string;
  profileId: string;
  name: string;
  dosage: string;
  frequency: string;
  timing: string;
  times: string[];
  takenToday: boolean;
  adherenceRate: number;
  category: 'Medicine' | 'Water' | 'Sleep' | 'Exercise' | 'Checkup' | 'Vaccination' | 'Appointment';
}

export interface HabitItem {
  id: string;
  key: 'sleep' | 'water' | 'walking' | 'workout' | 'medicine' | 'meditation';
  label: string;
  target: string;
  completedToday: boolean;
  streakDays: number;
}

export interface LabTestResult {
  name: string;
  value: string;
  unit?: string;
  referenceRange: string;
  status: 'Normal' | 'Borderline' | 'Abnormal' | 'Critical' | string;
  simpleExplanation: string;
  possibleCauses?: string[];
}

export interface AnalyzedReport {
  id: string;
  profileId: string;
  createdAt: string;
  reportTitle: string;
  reportDate?: string;
  extractedOcrText: string;
  overallSummary: string;
  tests: LabTestResult[];
  doctorQuestions: string[];
  nextSteps?: string[];
}

export interface FoodLogEntry {
  id: string;
  profileId: string;
  createdAt: string;
  mealTitle: string;
  totalCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  healthierAlternatives: string[];
}

export interface WearableProvider {
  id: 'apple_health' | 'google_fit' | 'fitbit' | 'garmin' | 'samsung_health';
  name: string;
  connected: boolean;
  lastSynced: string | null;
  steps: number;
  heartRate: number;
  sleepHours: number;
  caloriesBurned: number;
  bloodOxygen: number;
  workoutMinutes: number;
}

export interface SleepLogEntry {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  hours: number;
  quality: 'Restful' | 'Fair' | 'Interrupted';
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: string;
  stressLevel: string;
  text: string;
  aiSummary?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  topic: string;
  timestamp: string;
}

export interface ChildVaccination {
  id: string;
  vaccine: string;
  ageDue: string;
  status: 'Completed' | 'Due Soon' | 'Upcoming';
  date?: string;
}

export interface ChildGrowthRecord {
  id: string;
  date: string;
  heightCm: number;
  weightKg: number;
  tempC?: number;
}

export interface OfflineSyncItem {
  id: string;
  action: string;
  timestamp: string;
}
