import React, { useState } from 'react';
import { motion } from 'motion/react';
import { HeartPulse } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GradientButton } from './AuthInputs';

export const ProfileSetupScreen: React.FC = () => {
  const { userRecord, saveHealthOnboarding } = useAuth();
  const [heightCm, setHeightCm] = useState('168');
  const [weightKg, setWeightKg] = useState('64');
  const [age, setAge] = useState('30');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalConditions, setMedicalConditions] = useState('');
  const [healthGoals, setHealthGoals] = useState('Improve sleep quality and daily step count');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveHealthOnboarding({
        heightCm: Number(heightCm) || undefined,
        weightKg: Number(weightKg) || undefined,
        age: Number(age) || undefined,
        bloodGroup,
        emergencyContact,
        allergies,
        medicalConditions,
        healthGoals,
        skipped: false,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      await saveHealthOnboarding({ skipped: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-[#0F172A]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl rounded-[20px] border border-white/60 bg-white/90 p-7 shadow-xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2ECC71] to-[#00B8D9] text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Complete Your Health Profile
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Welcome, {userRecord?.fullName}. Personalize AI insights or skip anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSkip}
            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            Skip
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="hp-height" className="font-medium text-slate-600 dark:text-slate-300">
                Height (cm)
              </label>
              <input
                id="hp-height"
                type="number"
                min={30}
                max={300}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 font-mono-num text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="hp-weight" className="font-medium text-slate-600 dark:text-slate-300">
                Weight (kg)
              </label>
              <input
                id="hp-weight"
                type="number"
                min={1}
                max={500}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 font-mono-num text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="hp-age" className="font-medium text-slate-600 dark:text-slate-300">
                Age
              </label>
              <input
                id="hp-age"
                type="number"
                min={0}
                max={130}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 font-mono-num text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="hp-blood" className="font-medium text-slate-600 dark:text-slate-300">
                Blood Group
              </label>
              <select
                id="hp-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="hp-emergency" className="font-medium text-slate-600 dark:text-slate-300">
              Emergency Contact (Name & Phone)
            </label>
            <input
              id="hp-emergency"
              type="text"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="e.g. Vikram Sharma · +91 98765 43210"
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="hp-allergies" className="font-medium text-slate-600 dark:text-slate-300">
                Allergies
              </label>
              <input
                id="hp-allergies"
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Peanuts, None"
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="hp-conditions" className="font-medium text-slate-600 dark:text-slate-300">
                Medical Conditions
              </label>
              <input
                id="hp-conditions"
                type="text"
                value={medicalConditions}
                onChange={(e) => setMedicalConditions(e.target.value)}
                placeholder="e.g. Asthma, Hypertension, None"
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label htmlFor="hp-goals" className="font-medium text-slate-600 dark:text-slate-300">
              Health Goals
            </label>
            <textarea
              id="hp-goals"
              rows={2}
              value={healthGoals}
              onChange={(e) => setHealthGoals(e.target.value)}
              placeholder="e.g. Maintain steady blood sugar, build strength, sleep 8 hours..."
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <GradientButton type="submit" loading={saving}>
              Save & Enter Dashboard
            </GradientButton>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
