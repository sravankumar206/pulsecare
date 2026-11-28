import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  Pill,
  ScanLine,
  Stethoscope,
  Eye,
} from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import type { AnalyzedReport } from '../../types/health';
import { FileUploadBox } from '../common/VisualWidgets';
import { downloadLabReportPdf } from '../../utils/pdfGenerator';
import { apiFetch } from '../../lib/apiClient';

type ClinicalTab = 'reports' | 'symptoms' | 'medicine' | 'prescription' | 'image';

const SAMPLE_LAB_TEXT = `COMPREHENSIVE METABOLIC & LIPID PANEL - Date: 2026-11-24
Fasting Glucose: 108 mg/dL (Ref: 70 - 99 mg/dL)
HbA1c: 5.9 % (Ref: 4.0 - 5.6 %)
Total Cholesterol: 214 mg/dL (Ref: < 200 mg/dL)
LDL Cholesterol: 138 mg/dL (Ref: < 100 mg/dL)
HDL Cholesterol: 52 mg/dL (Ref: > 40 mg/dL)
Triglycerides: 145 mg/dL (Ref: < 150 mg/dL)
Hemoglobin: 13.4 g/dL (Ref: 12.0 - 15.5 g/dL)
Vitamin D (25-OH): 21 ng/mL (Ref: 30 - 100 ng/mL)
TSH: 2.3 mIU/L (Ref: 0.4 - 4.0 mIU/L)`;

export const ClinicalScansView: React.FC<{ onTriggerEmergency: () => void }> = ({
  onTriggerEmergency,
}) => {
  const {
    activeProfile,
    profileSummaryText,
    language,
    reports,
    addReport,
    medications,
    addMedication,
  } = useHealth();

  const [tab, setTab] = useState<ClinicalTab>('reports');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Report Analyzer state
  const [reportFile, setReportFile] = useState<{ data: string; mime: string; name: string } | null>(null);
  const [reportText, setReportText] = useState('');
  const [activeReport, setActiveReport] = useState<AnalyzedReport | null>(reports[0] ?? null);

  // 2. Symptom Checker state
  const [symptomInput, setSymptomInput] = useState('');
  const [symptomHistory, setSymptomHistory] = useState<Array<{ role: string; text: string }>>([]);
  const [symptomResult, setSymptomResult] = useState<{
    urgencyLevel: string;
    urgencyReason: string;
    followUpQuestions: string[];
    possibleConditions: Array<{ name: string; likelihoodNote?: string; description: string }>;
    careRecommendation: string;
    homeCareTips: string[];
    whenToSeekMedicalCare?: string[];
    firstAidSteps?: string[];
    showNearbyHospitals?: boolean;
  } | null>(null);
  const [nearbyPlaces, setNearbyPlaces] = useState<{
    summary: string;
    places: Array<{ title: string; uri: string; snippet?: string }>;
  } | null>(null);

  // 3. Medicine Scanner state
  const [medFile, setMedFile] = useState<{ data: string; mime: string; name: string } | null>(null);
  const [medQuery, setMedQuery] = useState('');
  const [medResult, setMedResult] = useState<{
    medicineName: string;
    activeIngredients: string[];
    category: string;
    uses: string[];
    dosageGuidance: string;
    sideEffects: string[];
    warnings: string[];
    storage: string;
    isDuplicate: boolean;
    duplicateDetails?: string;
  } | null>(null);

  // 4. Prescription Reader state
  const [rxFile, setRxFile] = useState<{ data: string; mime: string; name: string } | null>(null);
  const [rxText, setRxText] = useState('');
  const [rxResult, setRxResult] = useState<{
    rawOcrText: string;
    prescriberInfo?: string;
    unreadableSections: string[];
    medications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      timing: string;
      duration?: string;
      confidence: string;
      reminderTimes: string[];
    }>;
    safetyNote: string;
  } | null>(null);
  const [rxSavedNotice, setRxSavedNotice] = useState<string | null>(null);

  // 5. Skin/Wound/Eye/Nail Image Analysis state
  const [imgFile, setImgFile] = useState<{ data: string; mime: string; name: string } | null>(null);
  const [imgCategory, setImgCategory] = useState<'Skin Rash' | 'Wound' | 'Burn' | 'Eye' | 'Nail'>('Skin Rash');
  const [imgNotes, setImgNotes] = useState('');
  const [imgResult, setImgResult] = useState<{
    category: string;
    visualObservations: string[];
    educationalSummary: string;
    possibleFactors?: string[];
    confidenceLevel: string;
    severityIndicator: string;
    safeCareTips: string[];
    redFlagsToWatch?: string[];
    consultationAdvice: string;
  } | null>(null);

  const handleAnalyzeReport = async (overrideText?: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: reportFile?.data,
          mimeType: reportFile?.mime,
          reportText: overrideText ?? reportText,
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report analysis failed');
      const saved: AnalyzedReport = {
        id: `rep_${Date.now()}`,
        profileId: activeProfile.id,
        createdAt: new Date().toISOString(),
        ...data,
      };
      addReport(saved);
      setActiveReport(saved);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to analyze report');
    } finally {
      setLoading(false);
    }
  };

  const handleSymptomSubmit = async (customText?: string) => {
    const query = (customText ?? symptomInput).trim();
    if (!query) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/symptom-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms: query,
          history: symptomHistory,
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Symptom check failed');
      setSymptomHistory((prev) => [...prev, { role: 'Patient', text: query }, { role: 'Triage AI', text: data.careRecommendation }]);
      setSymptomResult(data);
      setSymptomInput('');
      if (data.urgencyLevel === 'Emergency') {
        onTriggerEmergency();
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to assess symptoms');
    } finally {
      setLoading(false);
    }
  };

  const handleFindNearbyHospitals = async () => {
    setErrorMsg(null);
    setLoading(true);
    const fetchWithCoords = async (lat?: number, lng?: number) => {
      try {
        const res = await apiFetch('/api/ai/nearby-care', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng, query: 'nearest hospitals and urgent care clinics', language }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to find nearby clinics');
        setNearbyPlaces(data);
      } catch (e) {
        setErrorMsg(e instanceof Error ? e.message : 'Could not fetch nearby care');
      } finally {
        setLoading(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => fetchWithCoords(pos.coords.latitude, pos.coords.longitude),
        () => fetchWithCoords()
      );
    } else {
      fetchWithCoords();
    }
  };

  const handleScanMedicine = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const currentMeds = medications
        .filter((m) => m.profileId === activeProfile.id)
        .map((m) => `${m.name} (${m.dosage})`);
      const res = await apiFetch('/api/ai/scan-medicine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: medFile?.data,
          mimeType: medFile?.mime,
          medicineQuery: medQuery,
          currentMedications: currentMeds,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Medicine scan failed');
      setMedResult(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to scan medicine');
    } finally {
      setLoading(false);
    }
  };

  const handleReadPrescription = async () => {
    setErrorMsg(null);
    setRxSavedNotice(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/read-prescription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: rxFile?.data,
          mimeType: rxFile?.mime,
          prescriptionText: rxText,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Prescription OCR failed');
      setRxResult(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to read prescription');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoFillReminders = () => {
    if (!rxResult?.medications.length) return;
    rxResult.medications.forEach((m) => {
      addMedication({
        profileId: activeProfile.id,
        name: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        timing: m.timing,
        times: m.reminderTimes?.length ? m.reminderTimes : ['09:00'],
        takenToday: false,
        adherenceRate: 100,
        category: 'Medicine',
      });
    });
    setRxSavedNotice(`Added ${rxResult.medications.length} medication reminder(s) to ${activeProfile.name}'s schedule.`);
  };

  const handleAnalyzeClinicalImage = async () => {
    if (!imgFile) {
      setErrorMsg('Please select an image first.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: imgFile.data,
          mimeType: imgFile.mime,
          category: imgCategory,
          notes: imgNotes,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image analysis failed');
      setImgResult(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to analyze image');
    } finally {
      setLoading(false);
    }
  };

  const statusTone = (status: string) => {
    const s = status.toLowerCase();
    if (s.includes('critical') || s.includes('emergency')) {
      return 'bg-rose-600/10 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
    }
    if (s.includes('abnormal') || s.includes('urgent')) {
      return 'bg-amber-600/10 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
    }
    if (s.includes('borderline') || s.includes('moderate')) {
      return 'bg-sky-600/10 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300';
    }
    return 'bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Segmented Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'reports', label: 'Report Analyzer', icon: FileText },
          { id: 'symptoms', label: 'Symptom Checker', icon: Stethoscope },
          { id: 'medicine', label: 'Medicine Scanner', icon: Pill },
          { id: 'prescription', label: 'Prescription Reader', icon: ScanLine },
          { id: 'image', label: 'Skin & Wound Vision', icon: Eye },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id as ClinicalTab);
                setErrorMsg(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: AI MEDICAL REPORT ANALYZER */}
      {tab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Medical Report Analyzer</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Upload PDF, JPG, or PNG lab reports. OCR extracts all values and explains abnormal findings clearly.
              </p>
            </div>

            <FileUploadBox
              accept=".pdf,image/png,image/jpeg,image/webp"
              label="Upload Lab Report (PDF, JPG, PNG)"
              sublabel="Supports blood panels, lipid tests, thyroid, CBC, and discharge summaries"
              previewUrl={reportFile?.data}
              fileName={reportFile?.name}
              onFileSelected={(data, mime, name) => setReportFile({ data, mime, name })}
            />

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Or paste lab report text
                </label>
                <button
                  type="button"
                  onClick={() => setReportText(SAMPLE_LAB_TEXT)}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  Load Sample Lab Panel
                </button>
              </div>
              <textarea
                rows={5}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder="Paste lab test text or notes here..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-mono text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleAnalyzeReport()}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Extracting & Analyzing Report...' : 'Analyze Medical Report'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {!activeReport ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                <FileText className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  No report analyzed yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Upload a PDF/image or click "Load Sample Lab Panel" to see plain-language biomarker interpretation.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{activeReport.reportTitle}</h3>
                    <p className="text-xs text-slate-500">
                      {activeReport.reportDate || activeReport.createdAt.slice(0, 10)} · {activeReport.tests.length} biomarkers evaluated
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadLabReportPdf(activeReport, activeProfile)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF Summary
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeReport.overallSummary}
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2 pr-3 font-semibold">Test</th>
                        <th className="py-2 pr-3 font-semibold">Result</th>
                        <th className="py-2 pr-3 font-semibold">Normal Range</th>
                        <th className="py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeReport.tests.map((test, idx) => (
                        <tr key={idx} className="align-top">
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-slate-900 dark:text-white">{test.name}</p>
                            <p className="mt-1 text-slate-600 dark:text-slate-400">{test.simpleExplanation}</p>
                            {test.possibleCauses && test.possibleCauses.length > 0 && (
                              <p className="mt-1 text-[11px] text-slate-500">
                                Possible causes: {test.possibleCauses.join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {test.value} {test.unit || ''}
                          </td>
                          <td className="py-3 pr-3 font-mono-num text-slate-500 whitespace-nowrap">
                            {test.referenceRange}
                          </td>
                          <td className="py-3">
                            <span className={`inline-block rounded-md px-2 py-1 text-[11px] font-semibold ${statusTone(test.status)}`}>
                              {test.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activeReport.doctorQuestions.length > 0 && (
                  <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Questions to Ask Your Doctor
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {activeReport.doctorQuestions.map((q, i) => (
                        <li key={i}>• {q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <details className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                    View Extracted OCR Text
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    {activeReport.extractedOcrText}
                  </pre>
                </details>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: AI SYMPTOM CHECKER */}
      {tab === 'symptoms' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Symptom Checker</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Describe how you feel. The virtual clinician asks follow-up questions, evaluates urgency, and locates nearby care.
            </p>

            <textarea
              rows={4}
              value={symptomInput}
              onChange={(e) => setSymptomInput(e.target.value)}
              placeholder="e.g., Mild fever 100.8°F since yesterday evening with body aches and dry cough..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSymptomSubmit()}
                className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {loading ? 'Assessing Symptoms...' : 'Check Symptoms'}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleFindNearbyHospitals}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <MapPin className="h-4 w-4 text-teal-600" />
                Nearby Clinics
              </button>
            </div>

            {symptomHistory.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500">Assessment Thread</p>
                <div className="max-h-48 space-y-2 overflow-y-auto text-xs">
                  {symptomHistory.map((item, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
                      <span className="font-semibold text-slate-900 dark:text-white">{item.role}: </span>
                      <span className="text-slate-700 dark:text-slate-300">{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-5">
            {!symptomResult ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                <Stethoscope className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Enter symptoms to begin triage guidance
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Detects Normal, Moderate, Urgent, or Emergency warning signs automatically.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500">Triage Urgency Classification</p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Urgency: {symptomResult.urgencyLevel}
                    </h3>
                  </div>
                  <span className={`rounded-lg px-3 py-1.5 text-xs font-bold ${statusTone(symptomResult.urgencyLevel)}`}>
                    {symptomResult.urgencyLevel}
                  </span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {symptomResult.urgencyReason} — {symptomResult.careRecommendation}
                </p>

                {symptomResult.followUpQuestions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Follow-up Questions</h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {symptomResult.followUpQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSymptomInput(`Regarding "${q}": `)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Possible Conditions (Educational — Not a Diagnosis)
                  </h4>
                  <div className="mt-2 space-y-2">
                    {symptomResult.possibleConditions.map((c, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {c.name} {c.likelihoodNote ? <span className="text-xs font-normal text-slate-500">· {c.likelihoodNote}</span> : null}
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{c.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Home Care Guidance</h4>
                    <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {symptomResult.homeCareTips.map((tip, idx) => (
                        <li key={idx}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                  {symptomResult.whenToSeekMedicalCare && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">When to See a Doctor</h4>
                      <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {symptomResult.whenToSeekMedicalCare.map((w, idx) => (
                          <li key={idx}>• {w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </>
            )}

            {nearbyPlaces && (
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Nearby Hospitals & Clinics</h4>
                <p className="mt-1 whitespace-pre-line text-xs text-slate-600 dark:text-slate-300">
                  {nearbyPlaces.summary}
                </p>
                {nearbyPlaces.places.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {nearbyPlaces.places.map((p, idx) => (
                      <li key={idx}>
                        <a
                          href={p.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          {p.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: AI MEDICINE SCANNER */}
      {tab === 'medicine' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Medicine Scanner</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scan a medicine strip/bottle or type its name to check uses, dosage, side effects, storage, and duplicate ingredients.
            </p>
            <FileUploadBox
              accept="image/*"
              label="Scan Medicine Strip or Bottle"
              sublabel="Upload clear photo of front/back label"
              previewUrl={medFile?.data}
              fileName={medFile?.name}
              onFileSelected={(data, mime, name) => setMedFile({ data, mime, name })}
            />
            <input
              type="text"
              value={medQuery}
              onChange={(e) => setMedQuery(e.target.value)}
              placeholder="Or enter medicine name (e.g. Amlodipine 5mg, Dolo 650)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleScanMedicine}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Identifying Medicine...' : 'Identify & Check Duplicates'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {!medResult ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                <Pill className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Scan or enter any medication
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{medResult.medicineName}</h3>
                    <p className="text-xs text-slate-500">
                      {medResult.category} · Active: {medResult.activeIngredients.join(', ')}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      medResult.isDuplicate
                        ? 'bg-rose-600/10 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    }`}
                  >
                    {medResult.isDuplicate ? 'Duplicate Medicine Detected' : 'No Duplicate Found'}
                  </span>
                </div>

                {medResult.isDuplicate && medResult.duplicateDetails && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                    {medResult.duplicateDetails}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white">Uses</h4>
                    <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                      {medResult.uses.map((u, i) => <li key={i}>• {u}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white">Dosage & Storage</h4>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-400">{medResult.dosageGuidance}</p>
                    <p className="mt-2 font-medium text-slate-700 dark:text-slate-300">Storage: {medResult.storage}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white">Side Effects</h4>
                    <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                      {medResult.sideEffects.map((s, i) => <li key={i}>• {s}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white">Warnings</h4>
                    <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                      {medResult.warnings.map((w, i) => <li key={i}>• {w}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: AI PRESCRIPTION READER */}
      {tab === 'prescription' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Prescription Reader</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload handwritten prescriptions to extract medicines, flag unreadable handwriting, generate a schedule, and auto-fill reminders.
            </p>
            <FileUploadBox
              accept="image/*,.pdf"
              label="Upload Handwritten Prescription"
              sublabel="JPG, PNG, or PDF"
              previewUrl={rxFile?.data}
              fileName={rxFile?.name}
              onFileSelected={(data, mime, name) => setRxFile({ data, mime, name })}
            />
            <textarea
              rows={3}
              value={rxText}
              onChange={(e) => setRxText(e.target.value)}
              placeholder="Optional: paste prescription text or sample (e.g. Tab. Amoxicillin 500mg 1-0-1 x 5 days after food)..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleReadPrescription}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Reading Prescription...' : 'Read Prescription & Build Schedule'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-4">
            {!rxResult ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                <ScanLine className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Upload a prescription to decode schedule
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Extracted Medication Schedule</h3>
                    {rxResult.prescriberInfo && (
                      <p className="text-xs text-slate-500">{rxResult.prescriberInfo}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoFillReminders}
                    className="rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Auto-Fill Medicine Reminders
                  </button>
                </div>

                {rxSavedNotice && (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    {rxSavedNotice}
                  </div>
                )}

                {rxResult.unreadableSections.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <p className="font-semibold">Unclear Handwriting Detected — Verify with Pharmacist:</p>
                    <ul className="mt-1 space-y-0.5">
                      {rxResult.unreadableSections.map((u, i) => <li key={i}>• {u}</li>)}
                    </ul>
                  </div>
                )}

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rxResult.medications.map((m, idx) => (
                    <div key={idx} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {m.name} · {m.dosage}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">
                          {m.frequency} · {m.timing} {m.duration ? `· ${m.duration}` : ''}
                        </p>
                      </div>
                      <div className="text-right font-mono-num">
                        <p className="font-semibold text-teal-700 dark:text-teal-400">{m.reminderTimes.join(', ')}</p>
                        <p className="text-[11px] text-slate-500">Confidence: {m.confidence}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-500">{rxResult.safetyNote}</p>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: AI SKIN / WOUND / BURN / EYE / NAIL IMAGE ANALYSIS */}
      {tab === 'image' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Visual Health Analysis</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Educational visual inspection for skin rashes, wounds, burns, eyes, or nails with confidence indicator and professional care guidance.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(['Skin Rash', 'Wound', 'Burn', 'Eye', 'Nail'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setImgCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    imgCategory === cat
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <FileUploadBox
              accept="image/*"
              label={`Upload ${imgCategory} Photo`}
              sublabel="Use good lighting and sharp focus"
              previewUrl={imgFile?.data}
              fileName={imgFile?.name}
              onFileSelected={(data, mime, name) => setImgFile({ data, mime, name })}
            />
            <input
              type="text"
              value={imgNotes}
              onChange={(e) => setImgNotes(e.target.value)}
              placeholder="Duration, itching, pain, or context..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleAnalyzeClinicalImage}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Analyzing Image...' : 'Run Educational Image Analysis'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {!imgResult ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                <Eye className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Upload a photo to receive educational visual observations
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{imgResult.category} Analysis</h3>
                    <p className="text-slate-500">{imgResult.confidenceLevel}</p>
                  </div>
                  <span className={`rounded-md px-2.5 py-1 font-semibold ${statusTone(imgResult.severityIndicator)}`}>
                    {imgResult.severityIndicator}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{imgResult.educationalSummary}</p>
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white">Visual Observations</h4>
                  <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                    {imgResult.visualObservations.map((v, i) => <li key={i}>• {v}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white">Safe Care Guidance</h4>
                  <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                    {imgResult.safeCareTips.map((c, i) => <li key={i}>• {c}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  {imgResult.consultationAdvice}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
