import React, { useState } from 'react';
import { Activity, BookOpen, CalendarCheck, Download, FileBarChart, ShieldAlert } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { downloadDoctorPrepPdf, downloadHealthCategoryPdf } from '../../utils/pdfGenerator';
import { apiFetch } from '../../lib/apiClient';

type InsightsTab = 'risks' | 'insights' | 'education' | 'doctor_prep' | 'pdf_center';

export const InsightsReportsView: React.FC = () => {
  const {
    activeProfile,
    profileSummaryText,
    language,
    healthScore,
    medications,
    reports,
    foodLogs,
    habits,
    sleepLogs,
    wearables,
  } = useHealth();

  const [tab, setTab] = useState<InsightsTab>('risks');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 11. Risk Prediction
  const [risks, setRisks] = useState<Array<{
    condition: string;
    riskPercentage: number;
    riskBand: string;
    contributingFactors: string[];
    preventionTips: string[];
  }> | null>(null);
  const [riskDisclaimer, setRiskDisclaimer] = useState('');

  // 12. Health Insights
  const [period, setPeriod] = useState<'Weekly' | 'Monthly' | 'Annual'>('Weekly');
  const [insights, setInsights] = useState<{
    period: string;
    healthScore: number;
    executiveSummary: string;
    improvements: string[];
    riskAreas: string[];
    personalizedAdvice: string[];
  } | null>(null);

  // 18. Disease Education
  const [diseaseQuery, setDiseaseQuery] = useState('Type 2 Diabetes');
  const [diseaseInfo, setDiseaseInfo] = useState<{
    conditionName: string;
    overview: string;
    causes: string[];
    symptoms: string[];
    riskFactors: string[];
    prevention: string[];
    treatmentOptions: string[];
    lifestyleTips: string[];
  } | null>(null);

  // 19. Doctor Prep
  const [visitReason, setVisitReason] = useState('Routine follow-up and lab review');
  const [personalNotes, setPersonalNotes] = useState('');
  const [doctorPrep, setDoctorPrep] = useState<{
    symptomSummary: string;
    keyTalkingPoints: string[];
    doctorQuestions: string[];
    visitChecklist: string[];
  } | null>(null);

  const runCoach = async (
    coachType: 'risk_prediction' | 'health_insights' | 'disease_education' | 'doctor_prep',
    payload: Record<string, unknown>
  ) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType,
          payload,
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI request failed');
      return data;
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Request failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handlePredictRisks = async () => {
    const data = await runCoach('risk_prediction', {
      healthScore,
      sleepLogs: sleepLogs.slice(-5),
      habits,
      wearableSteps: wearables.find((w) => w.connected)?.steps ?? 7800,
    });
    if (data) {
      setRisks(data.risks);
      setRiskDisclaimer(data.disclaimer);
    }
  };

  const handleGenerateInsights = async (targetPeriod: 'Weekly' | 'Monthly' | 'Annual') => {
    setPeriod(targetPeriod);
    const data = await runCoach('health_insights', {
      period: targetPeriod,
      healthScore,
      habits,
      sleepLogs,
      medicationsCount: medications.filter((m) => m.profileId === activeProfile.id).length,
    });
    if (data) setInsights(data);
  };

  const handleSearchDisease = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!diseaseQuery.trim()) return;
    const data = await runCoach('disease_education', { condition: diseaseQuery.trim() });
    if (data) setDiseaseInfo(data);
  };

  const handleDoctorPrep = async () => {
    const data = await runCoach('doctor_prep', {
      visitReason,
      medications: medications.filter((m) => m.profileId === activeProfile.id),
      recentReports: reports.slice(0, 2).map((r) => ({ title: r.reportTitle, summary: r.overallSummary })),
    });
    if (data) setDoctorPrep(data);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'risks', label: 'Risk Prediction', icon: ShieldAlert },
          { id: 'insights', label: 'Health Insights', icon: Activity },
          { id: 'education', label: 'Disease Education', icon: BookOpen },
          { id: 'doctor_prep', label: 'Doctor Prep', icon: CalendarCheck },
          { id: 'pdf_center', label: 'PDF Report Generator', icon: FileBarChart },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id as InsightsTab);
                setErrorMsg(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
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

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* 11. AI HEALTH RISK PREDICTION */}
      {tab === 'risks' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Health Risk Prediction</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estimates educational long-term risk indicators for Diabetes, Hypertension, Obesity, Heart Disease, and Sleep Disorders.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handlePredictRisks}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Analyzing Risk Factors...' : 'Run Risk Assessment'}
            </button>
          </div>

          {risks && (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {risks.map((r, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{r.condition}</h3>
                      <span className="font-mono-num text-base font-bold text-teal-700 dark:text-teal-400">
                        {r.riskPercentage}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          r.riskPercentage >= 60
                            ? 'bg-rose-600'
                            : r.riskPercentage >= 35
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, r.riskPercentage)}%` }}
                      />
                    </div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Band: {r.riskBand}</p>
                    <div className="text-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">Contributing Factors</p>
                      <ul className="mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        {r.contributingFactors.map((f, idx) => <li key={idx}>• {f}</li>)}
                      </ul>
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">Prevention Tips</p>
                      <ul className="mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        {r.preventionTips.map((p, idx) => <li key={idx}>• {p}</li>)}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
              {riskDisclaimer && <p className="text-xs text-slate-500">{riskDisclaimer}</p>}
            </>
          )}
        </section>
      )}

      {/* 12. AI HEALTH INSIGHTS */}
      {tab === 'insights' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Health Insights</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate Weekly, Monthly, or Annual reports covering Health Score, Improvements, Risk Areas, and Advice.
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['Weekly', 'Monthly', 'Annual'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={loading}
                  onClick={() => handleGenerateInsights(p)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    period === p && insights
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {p} Report
                </button>
              ))}
            </div>
          </div>

          {loading && <p className="text-sm text-slate-500">Generating {period} health insights...</p>}

          {insights && !loading && (
            <div className="space-y-5 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{insights.period} Health Report</h3>
                <span className="font-mono-num text-xl font-bold text-teal-700 dark:text-teal-400">
                  Score {insights.healthScore}/100
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{insights.executiveSummary}</p>
              <div className="grid gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="font-semibold text-emerald-700 dark:text-emerald-400">Improvements</h4>
                  <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                    {insights.improvements.map((i, idx) => <li key={idx}>• {i}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="font-semibold text-amber-700 dark:text-amber-400">Risk Areas</h4>
                  <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                    {insights.riskAreas.map((r, idx) => <li key={idx}>• {r}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="font-semibold text-teal-700 dark:text-teal-400">Personalized Advice</h4>
                  <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                    {insights.personalizedAdvice.map((a, idx) => <li key={idx}>• {a}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 18. AI DISEASE EDUCATION */}
      {tab === 'education' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Disease Education</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Plain-language breakdown of causes, symptoms, risk factors, prevention, treatment options, and lifestyle tips.
            </p>
          </div>
          <form onSubmit={handleSearchDisease} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={diseaseQuery}
              onChange={(e) => setDiseaseQuery(e.target.value)}
              placeholder="Enter any condition (e.g., Hypertension, PCOS, Asthma, Migraine)"
              className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Loading Guide...' : 'Explain Condition'}
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {['Type 2 Diabetes', 'Hypertension', 'PCOS', 'Thyroid Hypothyroidism', 'Asthma'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDiseaseQuery(c)}
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-teal-500 dark:border-slate-700 dark:text-slate-300"
              >
                {c}
              </button>
            ))}
          </div>

          {diseaseInfo && (
            <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{diseaseInfo.conditionName}</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300">{diseaseInfo.overview}</p>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
                {[
                  { title: 'Causes', items: diseaseInfo.causes },
                  { title: 'Common Symptoms', items: diseaseInfo.symptoms },
                  { title: 'Risk Factors', items: diseaseInfo.riskFactors },
                  { title: 'Prevention', items: diseaseInfo.prevention },
                  { title: 'Treatment Options', items: diseaseInfo.treatmentOptions },
                  { title: 'Lifestyle Tips', items: diseaseInfo.lifestyleTips },
                ].map((block) => (
                  <div key={block.title} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <h4 className="font-semibold text-slate-900 dark:text-white">{block.title}</h4>
                    <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                      {block.items.map((item, idx) => <li key={idx}>• {item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 19. AI DOCTOR PREPARATION */}
      {tab === 'doctor_prep' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Doctor Preparation</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Summarize symptoms and records, generate questions for your doctor, prepare visit notes, and export PDF.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleDoctorPrep}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Preparing Brief...' : 'Prepare Appointment Brief'}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Reason for Visit</label>
              <input
                type="text"
                value={visitReason}
                onChange={(e) => setVisitReason(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Personal Visit Notes</label>
              <input
                type="text"
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="Any extra symptoms or medication side effects to mention..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {doctorPrep && (
            <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Appointment Summary</h3>
                <button
                  type="button"
                  onClick={() =>
                    downloadDoctorPrepPdf(activeProfile, { ...doctorPrep, personalNotes })
                  }
                  className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Doctor Brief PDF
                </button>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{doctorPrep.symptomSummary}</p>
              <div className="grid gap-4 md:grid-cols-2 text-xs">
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white">Questions to Ask</h4>
                  <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                    {doctorPrep.doctorQuestions.map((q, i) => <li key={i}>• {q}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white">Visit Checklist</h4>
                  <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                    {doctorPrep.visitChecklist.map((c, i) => <li key={i}>• {c}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 17. AI REPORT GENERATOR (PDF EXPORT CENTER) */}
      {tab === 'pdf_center' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Report Generator (PDF)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generate downloadable clinical PDF summaries for {activeProfile.name}.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                {
                  cat: 'Health Summary',
                  desc: 'Composite health score, conditions, allergies, and daily habit streaks.',
                },
                {
                  cat: 'Medical History',
                  desc: 'Conditions, allergy alerts, and analyzed diagnostic reports on file.',
                },
                {
                  cat: 'Fitness Progress',
                  desc: 'Synced wearable step counts, sleep averages, and active movement streaks.',
                },
                {
                  cat: 'Nutrition Report',
                  desc: 'Logged meals, estimated calorie totals, and macronutrient summaries.',
                },
                {
                  cat: 'Medication Report',
                  desc: 'Active prescriptions, schedules, dosage timings, and adherence rates.',
                },
              ] as const
            ).map((item) => (
              <div
                key={item.cat}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 dark:border-slate-800"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.cat}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadHealthCategoryPdf(item.cat, activeProfile, {
                      healthScore,
                      medications,
                      reports,
                      foodLogs,
                      habits,
                      sleepLogs,
                      wearables,
                    })
                  }
                  className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download {item.cat} PDF
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
