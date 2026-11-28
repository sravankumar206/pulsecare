import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Plus,
  RefreshCw,
  Trash2,
  Watch,
} from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { t } from '../../utils/i18n';
import { HealthRing, WeeklyTrendChart } from '../common/VisualWidgets';
import type { NavSection } from '../../types/health';

export const OverviewView: React.FC<{ onNavigate: (s: NavSection) => void }> = ({ onNavigate }) => {
  const {
    activeProfile,
    language,
    healthScore,
    waterMl,
    waterTargetMl,
    addWater,
    weatherMode,
    setWeatherMode,
    activityLevel,
    setActivityLevel,
    medications,
    addMedication,
    toggleMedicationTaken,
    deleteMedication,
    habits,
    toggleHabit,
    wearables,
    toggleWearable,
    syncWearables,
    sleepLogs,
    foodLogs,
  } = useHealth();

  const labels = t(language);
  const [chartMetric, setChartMetric] = useState<'score' | 'steps' | 'sleep'>('score');
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [newReminderTime, setNewReminderTime] = useState('09:00');
  const [newReminderCat, setNewReminderCat] = useState<
    'Medicine' | 'Water' | 'Sleep' | 'Exercise' | 'Checkup' | 'Vaccination' | 'Appointment'
  >('Medicine');

  const profileMeds = medications.filter((m) => m.profileId === activeProfile.id);
  const connectedWearables = wearables.filter((w) => w.connected);
  const primaryWearable = connectedWearables[0];

  const avgSleep = sleepLogs.length
    ? Number((sleepLogs.reduce((s, l) => s + l.hours, 0) / sleepLogs.length).toFixed(1))
    : 7.5;
  const sleepScore = Math.min(98, Math.round((avgSleep / 8) * 92));
  const hydrationScore = Math.min(100, Math.round((waterMl / waterTargetMl) * 100));
  const habitScore = Math.round((habits.filter((h) => h.completedToday).length / habits.length) * 100);

  const todayCalories = foodLogs
    .filter((f) => f.profileId === activeProfile.id)
    .reduce((acc, f) => acc + f.totalCalories, 0);

  const weeklyData = useMemo(
    () => [
      { day: 'Mon', score: 78, steps: 7100, sleep: 7.6 },
      { day: 'Tue', score: 81, steps: 8340, sleep: 7.2 },
      { day: 'Wed', score: 74, steps: 6420, sleep: 6.2 },
      { day: 'Thu', score: 84, steps: 9120, sleep: 7.8 },
      { day: 'Fri', score: 86, steps: 8690, sleep: 7.6 },
      { day: 'Sat', score: 82, steps: 7850, sleep: 7.5 },
      { day: 'Sun', score: healthScore, steps: primaryWearable?.steps || 8420, sleep: avgSleep },
    ],
    [healthScore, primaryWearable?.steps, avgSleep]
  );

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      new Notification('PulseCare Smart Reminders Active', {
        body: `Reminders enabled for ${activeProfile.name}.`,
      });
    }
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReminderTitle.trim()) return;
    addMedication({
      profileId: activeProfile.id,
      name: newReminderTitle.trim(),
      dosage: newReminderCat === 'Medicine' ? 'As prescribed' : 'Scheduled',
      frequency: 'Daily',
      timing: 'Reminder',
      times: [newReminderTime],
      takenToday: false,
      adherenceRate: 100,
      category: newReminderCat,
    });
    setNewReminderTitle('');
  };

  return (
    <div className="space-y-8">
      {/* Top Hero Health Rings & KPI Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              {activeProfile.name} · {activeProfile.relation} · Age {activeProfile.age} · Blood {activeProfile.bloodGroup}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Daily Health Overview
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Live composite score combining medication adherence, hydration, sleep quality, and daily movement.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <HealthRing value={healthScore} label={labels.healthScore} sublabel="/ 100" />
            <HealthRing
              value={hydrationScore}
              label={labels.hydration}
              sublabel={`${(waterMl / 1000).toFixed(1)}L`}
              colorClass="stroke-sky-600 dark:stroke-sky-400"
            />
            <HealthRing
              value={sleepScore}
              label="Sleep Score"
              sublabel={`${avgSleep}h`}
              colorClass="stroke-indigo-600 dark:stroke-indigo-400"
            />
            <HealthRing
              value={habitScore}
              label="Habit Score"
              sublabel={`${habits.filter((h) => h.completedToday).length}/${habits.length}`}
              colorClass="stroke-emerald-600 dark:stroke-emerald-400"
            />
          </div>
        </div>

        {/* 4-column Wearable & Vital Metrics Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 dark:border-slate-800 sm:grid-cols-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Footprints className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>Steps Today</span>
            </div>
            <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              {(primaryWearable?.steps ?? 8420).toLocaleString()}
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <HeartPulse className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              <span>Resting Heart Rate</span>
            </div>
            <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              {primaryWearable?.heartRate ?? 71} bpm
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Calories Tracked</span>
            </div>
            <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              {(todayCalories || 1640).toLocaleString()} kcal
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Moon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Blood Oxygen</span>
            </div>
            <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              {primaryWearable?.bloodOxygen ?? 98}% SpO2
            </p>
          </div>
        </div>
      </section>

      {/* Weekly Trends + AI Recommendations */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Weekly Health Trends</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">7-day progression across synced metrics</p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['score', 'steps', 'sleep'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMetric(m)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chartMetric === m
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {m === 'score' ? 'Score' : m === 'steps' ? 'Steps' : 'Sleep'}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4">
            <WeeklyTrendChart data={weeklyData} metric={chartMetric} />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">AI Recommendations</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tailored for {activeProfile.name}
          </p>
          <ul className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <li className="border-b border-slate-100 pb-3 dark:border-slate-800">
              Hydration target adjusted to <span className="font-mono-num font-semibold">{waterTargetMl} ml</span> based on {weatherMode.toLowerCase()} weather and {activityLevel.toLowerCase()} activity.
            </li>
            <li className="border-b border-slate-100 pb-3 dark:border-slate-800">
              {profileMeds.some((m) => !m.takenToday)
                ? `${profileMeds.filter((m) => !m.takenToday).length} reminder(s) still pending today.`
                : 'All scheduled reminders completed today.'}
            </li>
            <li>
              Wednesday sleep dipped to <span className="font-mono-num font-semibold">6.2h</span> — try a 10-minute wind-down session in Sleep & Mind.
            </li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('clinical')}
              className="rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              Analyze Lab Report
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Ask AI Assistant
            </button>
          </div>
        </section>
      </div>

      {/* Hydration Assistant & Habit Tracker */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Feature 13: Hydration Assistant */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">AI Hydration Assistant</h3>
            </div>
            <span className="font-mono-num text-sm font-semibold text-sky-700 dark:text-sky-400">
              {waterMl} / {waterTargetMl} ml
            </span>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
              style={{ width: `${Math.min(100, Math.round((waterMl / waterTargetMl) * 100))}%` }}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400">Weather Adjustment</label>
              <select
                value={weatherMode}
                onChange={(e) => setWeatherMode(e.target.value as typeof weatherMode)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="Cool">Cool (-150 ml)</option>
                <option value="Mild">Mild (Baseline)</option>
                <option value="Humid">Humid (+350 ml)</option>
                <option value="Hot">Hot (+500 ml)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400">Activity Level</label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as typeof activityLevel)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="Sedentary">Sedentary</option>
                <option value="Moderate">Moderate (+300 ml)</option>
                <option value="High">High (+700 ml)</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addWater(250)}
              className="rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors"
            >
              +250 ml Glass
            </button>
            <button
              type="button"
              onClick={() => addWater(500)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              +500 ml Bottle
            </button>
            <button
              type="button"
              onClick={() => addWater(-250)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Undo
            </button>
          </div>
        </section>

        {/* Feature 14: AI Habit Tracker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{labels.habits}</h3>
            <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
              Habit Score {habitScore}%
            </span>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {habits.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5">
                <button
                  type="button"
                  onClick={() => toggleHabit(h.id)}
                  className="flex items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                      h.completedToday
                        ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {h.completedToday && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <p className={`text-sm font-medium ${h.completedToday ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>
                      {h.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Target: {h.target} · <span className="font-mono-num">{h.streakDays}d streak</span>
                    </p>
                  </div>
                </button>
                <span className="font-mono-num text-xs font-medium text-teal-700 dark:text-teal-400">
                  {h.streakDays >= 10 ? 'Milestone' : h.completedToday ? 'Done' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Smart Reminders & Wearable Integrations */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Feature 27: Smart Notifications & Today's Medications */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Smart Reminders & Medications</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Medicines, checkups, vaccinations, and daily routines
              </p>
            </div>
            <button
              type="button"
              onClick={requestNotifications}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Bell className="h-3.5 w-3.5" />
              {notifStatus === 'granted' ? 'Alerts Enabled' : 'Enable Alerts'}
            </button>
          </div>

          <form onSubmit={handleAddReminder} className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={newReminderTitle}
              onChange={(e) => setNewReminderTitle(e.target.value)}
              placeholder="Add medicine or checkup reminder..."
              className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <select
              value={newReminderCat}
              onChange={(e) => setNewReminderCat(e.target.value as typeof newReminderCat)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="Medicine">Medicine</option>
              <option value="Water">Water</option>
              <option value="Sleep">Sleep</option>
              <option value="Exercise">Exercise</option>
              <option value="Checkup">Checkup</option>
              <option value="Vaccination">Vaccination</option>
              <option value="Appointment">Appointment</option>
            </select>
            <input
              type="time"
              value={newReminderTime}
              onChange={(e) => setNewReminderTime(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono-num text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {profileMeds.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">No reminders set for {activeProfile.name}.</p>
            ) : (
              profileMeds.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3">
                  <button
                    type="button"
                    onClick={() => toggleMedicationTaken(m.id)}
                    className="flex items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border ${
                        m.takenToday
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {m.takenToday && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {m.name} <span className="text-xs font-normal text-slate-500">· {m.dosage}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {m.category} · {m.times.join(', ')} · {m.timing}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMedication(m.id)}
                    aria-label={`Delete ${m.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Feature 24: AI Wearable Integration */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Watch className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{labels.wearables}</h3>
            </div>
            <button
              type="button"
              onClick={syncWearables}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Now
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Import steps, heart rate, sleep, calories, blood oxygen, and workouts.
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {wearables.map((w) => (
              <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{w.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {w.connected
                      ? `Synced ${w.lastSynced} · ${w.steps.toLocaleString()} steps · ${w.heartRate} bpm · ${w.bloodOxygen}% SpO2`
                      : 'Not connected'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWearable(w.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    w.connected
                      ? 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900'
                  }`}
                >
                  {w.connected ? 'Connected' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
