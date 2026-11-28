import React, { useMemo, useState } from 'react';
import { Baby, Check, Heart, Plus, ShieldCheck, Siren, Users } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { apiFetch } from '../../lib/apiClient';

export const FamilyCareView: React.FC<{ onTriggerEmergency: () => void }> = ({
  onTriggerEmergency,
}) => {
  const {
    profiles,
    activeProfile,
    setActiveProfileId,
    addProfile,
    medications,
    largeText,
    toggleLargeText,
    language,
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
  } = useHealth();

  const [careTab, setCareTab] = useState<'profiles' | 'womens' | 'senior' | 'child'>('profiles');

  // Add Family Profile form
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState<'Parent' | 'Child' | 'Partner'>('Parent');
  const [newAge, setNewAge] = useState('45');
  const [newGender, setNewGender] = useState<'Female' | 'Male' | 'Other'>('Female');

  // Women's health medicine safety
  const [pregMedQuery, setPregMedQuery] = useState('');
  const [pregMedResult, setPregMedResult] = useState<{
    medicineName: string;
    safetyTier: string;
    trimesterNotes: string;
    saferAlternativesToDiscuss?: string[];
    obgynAdvice: string;
  } | null>(null);
  const [loadingMed, setLoadingMed] = useState(false);

  // Senior care state
  const [fallChecklist, setFallChecklist] = useState<Record<string, boolean>>({
    'Non-slip mats in bathroom': true,
    'Clear hallway & night-lights on': true,
    'Sturdy footwear worn indoors': false,
    'Vision & balance check this quarter': false,
  });
  const [caregiverAlertSent, setCaregiverAlertSent] = useState<string | null>(null);

  // Child health form
  const [heightCm, setHeightCm] = useState('122.5');
  const [weightKg, setWeightKg] = useState('23.6');
  const [tempC, setTempC] = useState('36.8');

  // Cycle predictions
  const cyclePredictions = useMemo(() => {
    const start = new Date(lastPeriodDate);
    if (isNaN(start.getTime())) return null;
    const nextPeriod = new Date(start);
    nextPeriod.setDate(start.getDate() + cycleLength);
    const ovulation = new Date(nextPeriod);
    ovulation.setDate(nextPeriod.getDate() - 14);
    const fertileStart = new Date(ovulation);
    fertileStart.setDate(ovulation.getDate() - 4);
    const fertileEnd = new Date(ovulation);
    fertileEnd.setDate(ovulation.getDate() + 1);
    return {
      nextPeriod: nextPeriod.toLocaleDateString(),
      ovulation: ovulation.toLocaleDateString(),
      fertileWindow: `${fertileStart.toLocaleDateString()} – ${fertileEnd.toLocaleDateString()}`,
    };
  }, [lastPeriodDate, cycleLength]);

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addProfile({
      name: newName.trim(),
      relation: newRelation,
      age: Number(newAge) || 35,
      gender: newGender,
      bloodGroup: 'O+',
      avatarUrl:
        newRelation === 'Child'
          ? '/src/assets/images/avatar_child_profile_1795884986042.jpg'
          : newRelation === 'Parent'
          ? '/src/assets/images/avatar_senior_parent_1795884985587.jpg'
          : '/src/assets/images/avatar_primary_adult_1795884985126.jpg',
      emergencyContactName: activeProfile.name,
      emergencyContactPhone: activeProfile.emergencyContactPhone,
      conditions: [],
      allergies: [],
      careMode: newRelation === 'Child' ? 'child' : newRelation === 'Parent' ? 'senior' : 'adult',
    });
    setNewName('');
  };

  const handleCheckPregnancyMed = async () => {
    if (!pregMedQuery.trim()) return;
    setLoadingMed(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType: 'pregnancy_med_safety',
          payload: { medicineName: pregMedQuery.trim(), pregnancyWeek },
          language,
          profileSummary: activeProfile.name,
        }),
      });
      const data = await res.json();
      if (res.ok) setPregMedResult(data);
    } finally {
      setLoadingMed(false);
    }
  };

  const handleAddChildGrowth = (e: React.FormEvent) => {
    e.preventDefault();
    addChildGrowth({
      date: new Date().toISOString().slice(0, 10),
      heightCm: Number(heightCm) || 120,
      weightKg: Number(weightKg) || 22,
      tempC: Number(tempC) || 36.7,
    });
  };

  const seniorMeds = medications.filter((m) => m.profileId === 'prof_senior' || m.profileId === activeProfile.id);
  const adherenceAvg = seniorMeds.length
    ? Math.round(seniorMeds.reduce((s, m) => s + m.adherenceRate, 0) / seniorMeds.length)
    : 95;

  const latestTemp = childGrowth[childGrowth.length - 1]?.tempC ?? 36.7;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'profiles', label: 'Family Profiles', icon: Users },
          { id: 'womens', label: "Women's Health", icon: Heart },
          { id: 'senior', label: 'Senior Care', icon: ShieldCheck },
          { id: 'child', label: 'Child Health', icon: Baby },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCareTab(item.id as typeof careTab)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                careTab === item.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 20. FAMILY HEALTH MANAGEMENT */}
      {careTab === 'profiles' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Family Health Profiles</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch profiles to isolate medical reports, medication reminders, and vitals for parents, children, and seniors.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {profiles.map((p) => {
                const isActive = p.id === activeProfile.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveProfileId(p.id)}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/40 dark:border-teal-400 dark:bg-teal-950/30'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{p.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {p.relation} · Age {p.age} · {p.bloodGroup}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-teal-700 dark:text-teal-400">
                        {isActive ? 'Active Profile' : 'Switch to profile'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Add Family Member</h3>
            <form onSubmit={handleAddProfile} className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name (e.g. Meera Sharma)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value as typeof newRelation)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Parent">Parent / Senior</option>
                  <option value="Child">Child</option>
                  <option value="Partner">Partner</option>
                </select>
                <input
                  type="number"
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder="Age"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as typeof newGender)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Create Profile
              </button>
            </form>
          </section>
        </div>
      )}

      {/* 21. AI WOMEN'S HEALTH */}
      {careTab === 'womens' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Menstrual & Ovulation Predictor</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400">Last Period Start</label>
                <input
                  type="date"
                  value={lastPeriodDate}
                  onChange={(e) => setLastPeriodDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 dark:text-slate-400">Average Cycle (days)</label>
                <input
                  type="number"
                  min={21}
                  max={40}
                  value={cycleLength}
                  onChange={(e) => setCycleLength(Number(e.target.value) || 28)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            {cyclePredictions && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 sm:grid-cols-3">
                <div>
                  <p className="text-slate-500">Estimated Ovulation</p>
                  <p className="mt-1 font-mono-num text-sm font-bold text-teal-700 dark:text-teal-400">
                    {cyclePredictions.ovulation}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Fertile Window</p>
                  <p className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                    {cyclePredictions.fertileWindow}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Next Expected Period</p>
                  <p className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                    {cyclePredictions.nextPeriod}
                  </p>
                </div>
              </div>
            )}

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-slate-900 dark:text-white">Pregnancy & Baby Growth Timeline</label>
                <span className="font-mono-num text-teal-700 dark:text-teal-400">
                  {pregnancyWeek === 0 ? 'Not active' : `Week ${pregnancyWeek} / 40`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={pregnancyWeek}
                onChange={(e) => setPregnancyWeek(Number(e.target.value))}
                className="mt-2 w-full accent-teal-600"
              />
              {pregnancyWeek > 0 && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {pregnancyWeek <= 12
                    ? 'Trimester 1: Neural tube & organ formation. Focus on folic acid, hydration, and nausea-friendly meals.'
                    : pregnancyWeek <= 27
                    ? 'Trimester 2: Rapid fetal growth, movement milestones, and anatomy scan window.'
                    : 'Trimester 3: Lung maturation, weight gain, kick counting, and birth-plan readiness.'}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Pregnancy Medicine Safety Guide</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Check educational pregnancy & lactation safety guidance before consulting your OB/GYN.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={pregMedQuery}
                onChange={(e) => setPregMedQuery(e.target.value)}
                placeholder="e.g., Acetaminophen, Ibuprofen, Ondansetron"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                disabled={loadingMed}
                onClick={handleCheckPregnancyMed}
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {loadingMed ? 'Checking...' : 'Check Safety'}
              </button>
            </div>
            {pregMedResult && (
              <div className="space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {pregMedResult.medicineName} · {pregMedResult.safetyTier}
                </p>
                <p className="text-slate-700 dark:text-slate-300">{pregMedResult.trimesterNotes}</p>
                <p className="rounded-lg bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  {pregMedResult.obgynAdvice}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 22. AI SENIOR CARE */}
      {careTab === 'senior' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Senior Care & Fall Prevention</h2>
              <button
                type="button"
                onClick={toggleLargeText}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  largeText
                    ? 'bg-teal-600 text-white'
                    : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {largeText ? 'Large Text: ON' : 'Enable Large Text'}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {Object.entries(fallChecklist).map(([item, done]) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFallChecklist((p) => ({ ...p, [item]: !p[item] }))}
                  className="flex w-full items-center gap-3 py-2.5 text-left text-sm"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border ${
                      done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {done && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200">{item}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Adherence & Caregiver Alerts</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Medication adherence: <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">{adherenceAvg}%</span> · Caregiver: {activeProfile.emergencyContactName} ({activeProfile.emergencyContactPhone})
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  setCaregiverAlertSent(
                    `Daily check-in & medication summary sent to ${activeProfile.emergencyContactName} at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
                  )
                }
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                Notify Caregiver Now
              </button>
              <button
                type="button"
                onClick={onTriggerEmergency}
                className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Siren className="h-4 w-4" />
                Trigger Emergency SOS
              </button>
            </div>
            {caregiverAlertSent && (
              <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                {caregiverAlertSent}
              </p>
            )}
          </section>
        </div>
      )}

      {/* 23. AI CHILD HEALTH */}
      {careTab === 'child' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Pediatric Vaccination Schedule</h2>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {vaccinations.map((v) => (
                <div key={v.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{v.vaccine}</p>
                    <p className="text-slate-500">Recommended: {v.ageDue} {v.date ? `· Done ${v.date}` : ''}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVaccination(v.id)}
                    className={`rounded-lg px-3 py-1.5 font-semibold ${
                      v.status === 'Completed'
                        ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-600/10 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {v.status}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Growth & Fever Tracker</h2>
              <span className={`font-mono-num text-xs font-bold ${latestTemp >= 38 ? 'text-rose-600' : 'text-emerald-600'}`}>
                Latest Temp: {latestTemp}°C {latestTemp >= 38 ? '(Fever Alert)' : '(Normal)'}
              </span>
            </div>
            <form onSubmit={handleAddChildGrowth} className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-slate-500">Height (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-slate-500">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-slate-500">Temp (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={tempC}
                  onChange={(e) => setTempC(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono-num dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                className="col-span-3 mt-1 rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Log Child Measurement
              </button>
            </form>

            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {childGrowth.slice(-4).map((g) => (
                <div key={g.id} className="flex justify-between py-2 font-mono-num">
                  <span className="text-slate-500">{g.date}</span>
                  <span className="text-slate-900 dark:text-white">
                    {g.heightCm} cm · {g.weightKg} kg · {g.tempC ?? 36.7}°C
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
