import React, { useEffect, useState } from 'react';
import { Brain, Moon, Wind } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { apiFetch } from '../../lib/apiClient';

export const SleepMindView: React.FC = () => {
  const {
    profileSummaryText,
    language,
    sleepLogs,
    addSleepLog,
    journalEntries,
    addJournalEntry,
  } = useHealth();

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Feature 8: Sleep Coach
  const [bedtime, setBedtime] = useState('23:15');
  const [wakeTime, setWakeTime] = useState('06:45');
  const [sleepQuality, setSleepQuality] = useState<'Restful' | 'Fair' | 'Interrupted'>('Restful');
  const [sleepAnalysis, setSleepAnalysis] = useState<{
    sleepScore: number;
    irregularHabitsDetected: string[];
    bedtimeRoutine: string[];
    relaxationExercises: string[];
    coachingSummary: string;
  } | null>(null);

  // Feature 9: Mental Wellness & Breathing
  const [mood, setMood] = useState('Calm');
  const [journalText, setJournalText] = useState('');
  const [mentalResult, setMentalResult] = useState<{
    moodSummary: string;
    stressLevel: string;
    affirmations: string[];
    meditationGuidance: string;
    motivationalMessage: string;
  } | null>(null);

  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale (4s)' | 'Hold (7s)' | 'Exhale (8s)'>('Inhale (4s)');

  useEffect(() => {
    if (!breathingActive) return;
    let tick = 0;
    const phases: Array<'Inhale (4s)' | 'Hold (7s)' | 'Exhale (8s)'> = [
      'Inhale (4s)',
      'Hold (7s)',
      'Exhale (8s)',
    ];
    const id = setInterval(() => {
      tick = (tick + 1) % 19;
      if (tick < 4) setBreathPhase(phases[0]);
      else if (tick < 11) setBreathPhase(phases[1]);
      else setBreathPhase(phases[2]);
    }, 1000);
    return () => clearInterval(id);
  }, [breathingActive]);

  const handleLogSleep = (e: React.FormEvent) => {
    e.preventDefault();
    const [bh, bm] = bedtime.split(':').map(Number);
    const [wh, wm] = wakeTime.split(':').map(Number);
    let diff = wh * 60 + wm - (bh * 60 + bm);
    if (diff <= 0) diff += 24 * 60;
    const hours = Number((diff / 60).toFixed(1));
    addSleepLog({
      date: new Date().toLocaleDateString('en-US', { weekday: 'short' }),
      bedtime,
      wakeTime,
      hours,
      quality: sleepQuality,
    });
  };

  const handleAnalyzeSleep = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType: 'sleep',
          payload: { sleepLogs },
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sleep analysis failed');
      setSleepAnalysis(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to analyze sleep');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeMental = async () => {
    if (!journalText.trim()) {
      setErrorMsg('Please write a short reflection or check-in note first.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType: 'mental',
          payload: { mood, journalText },
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mental wellness check failed');
      setMentalResult(data);
      addJournalEntry({
        date: new Date().toLocaleDateString(),
        mood,
        stressLevel: data.stressLevel,
        text: journalText,
        aiSummary: data.moodSummary,
      });
      setJournalText('');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to analyze mood');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* FEATURE 8: AI SLEEP COACH */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Moon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Sleep Coach</h2>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleAnalyzeSleep}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? 'Analyzing...' : 'Analyze Sleep Habits'}
            </button>
          </div>

          <form onSubmit={handleLogSleep} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="text-[11px] font-medium text-slate-500">Bedtime</label>
              <input
                type="time"
                value={bedtime}
                onChange={(e) => setBedtime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono-num dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500">Wake Time</label>
              <input
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono-num dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500">Quality</label>
              <select
                value={sleepQuality}
                onChange={(e) => setSleepQuality(e.target.value as typeof sleepQuality)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Restful">Restful</option>
                <option value="Fair">Fair</option>
                <option value="Interrupted">Interrupted</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Log Night
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {sleepLogs.slice(-5).map((log) => (
              <div key={log.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {log.date} · {log.bedtime} – {log.wakeTime}
                </span>
                <span className="font-mono-num text-slate-600 dark:text-slate-400">
                  {log.hours}h · {log.quality}
                </span>
              </div>
            ))}
          </div>

          {sleepAnalysis && (
            <div className="space-y-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">AI Sleep Score</span>
                <span className="font-mono-num text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  {sleepAnalysis.sleepScore}/100
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">{sleepAnalysis.coachingSummary}</p>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Irregular Patterns Detected</p>
                <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                  {sleepAnalysis.irregularHabitsDetected.map((h, i) => <li key={i}>• {h}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Recommended Bedtime Routine</p>
                <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                  {sleepAnalysis.bedtimeRoutine.map((r, i) => <li key={i}>• {r}</li>)}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* FEATURE 9: AI MENTAL WELLNESS COACH */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Mental Wellness Coach</h2>
            </div>
            <button
              type="button"
              onClick={() => setBreathingActive((b) => !b)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Wind className="h-3.5 w-3.5 text-teal-600" />
              {breathingActive ? 'Stop 4-7-8 Breathing' : '4-7-8 Breathing Guide'}
            </button>
          </div>

          {breathingActive && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-teal-200 bg-teal-50/50 py-6 dark:border-teal-900/60 dark:bg-teal-950/20">
              <div
                className={`flex h-24 w-24 items-center justify-center rounded-full bg-teal-600/20 text-teal-800 dark:bg-teal-400/20 dark:text-teal-200 transition-transform duration-1000 ${
                  breathPhase.startsWith('Inhale')
                    ? 'scale-125'
                    : breathPhase.startsWith('Hold')
                    ? 'scale-110'
                    : 'scale-90'
                }`}
              >
                <span className="text-xs font-bold text-center px-2">{breathPhase}</span>
              </div>
              <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
                Follow the rhythmic circle to calm your nervous system.
              </p>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Current Mood</label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['Calm', 'Energized', 'Stressed', 'Anxious', 'Tired', 'Low'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    mood === m
                      ? 'bg-teal-600 text-white'
                      : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Daily Journal Entry</label>
            <textarea
              rows={3}
              value={journalText}
              onChange={(e) => setJournalText(e.target.value)}
              placeholder="Write down how your day felt, stressors, or gratitude notes..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleAnalyzeMental}
              className="mt-2 w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Analyzing Mood & Stress...' : 'Save Journal & Get AI Coaching'}
            </button>
          </div>

          {mentalResult && (
            <div className="space-y-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">Stress Detection</span>
                <span className="rounded-md bg-teal-600/10 px-2.5 py-1 font-semibold text-teal-700 dark:text-teal-300">
                  {mentalResult.stressLevel} Stress
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">{mentalResult.moodSummary}</p>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Positive Affirmations</p>
                <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                  {mentalResult.affirmations.map((a, i) => <li key={i}>• {a}</li>)}
                </ul>
              </div>
              <p className="rounded-lg bg-slate-50 p-3 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <span className="font-semibold">Guided Meditation: </span>
                {mentalResult.meditationGuidance}
              </p>
              <p className="font-medium text-teal-700 dark:text-teal-400">{mentalResult.motivationalMessage}</p>
            </div>
          )}

          {journalEntries.length > 0 && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500">Recent Reflections</p>
              <div className="mt-2 space-y-2 max-h-32 overflow-y-auto text-xs">
                {journalEntries.slice(0, 3).map((j) => (
                  <div key={j.id} className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
                    <span className="font-semibold text-slate-900 dark:text-white">{j.date} · {j.mood}: </span>
                    <span className="text-slate-600 dark:text-slate-400">{j.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
