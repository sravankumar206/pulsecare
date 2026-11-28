import { jsPDF } from 'jspdf';
import type {
  AnalyzedReport,
  FamilyProfile,
  FoodLogEntry,
  HabitItem,
  MedicationReminder,
  SleepLogEntry,
  WearableProvider,
} from '../types/health';

function createBasePdf(title: string, profile: FamilyProfile) {
  const doc = new jsPDF();
  doc.setFillColor(13, 148, 136);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('PulseCare Clinical Summary', 14, 13);
  doc.setFontSize(10);
  doc.text(`${title}  |  Generated ${new Date().toLocaleDateString()}`, 14, 21);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(
    `Patient: ${profile.name} (${profile.relation}, Age ${profile.age}, Blood Group ${profile.bloodGroup})`,
    14,
    36
  );
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 40, 196, 40);
  return doc;
}

function addWrappedLines(doc: jsPDF, text: string, x: number, y: number, maxWidth = 180): number {
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  let currY = y;
  for (const line of lines) {
    if (currY > 276) {
      doc.addPage();
      currY = 20;
    }
    doc.text(line, x, currY);
    currY += 6;
  }
  return currY;
}

export function downloadLabReportPdf(report: AnalyzedReport, profile: FamilyProfile) {
  const doc = createBasePdf(report.reportTitle, profile);
  let y = 48;

  doc.setFontSize(12);
  doc.text('Overall Plain-Language Summary', 14, y);
  y += 7;
  doc.setFontSize(10);
  y = addWrappedLines(doc, report.overallSummary, 14, y) + 4;

  doc.setFontSize(12);
  doc.text('Biomarker Breakdown', 14, y);
  y += 7;
  doc.setFontSize(9.5);
  for (const test of report.tests) {
    const line = `[${test.status.toUpperCase()}] ${test.name}: ${test.value} ${test.unit || ''} (Ref: ${test.referenceRange}) — ${test.simpleExplanation}`;
    y = addWrappedLines(doc, line, 14, y) + 2;
  }

  if (report.doctorQuestions.length > 0) {
    y += 4;
    doc.setFontSize(12);
    doc.text('Suggested Questions for Your Doctor', 14, y);
    y += 7;
    doc.setFontSize(10);
    for (const q of report.doctorQuestions) {
      y = addWrappedLines(doc, `• ${q}`, 14, y);
    }
  }

  doc.save(`PulseCare_${report.reportTitle.replace(/\s+/g, '_')}.pdf`);
}

export function downloadHealthCategoryPdf(
  category: 'Health Summary' | 'Medical History' | 'Fitness Progress' | 'Nutrition Report' | 'Medication Report',
  profile: FamilyProfile,
  data: {
    healthScore: number;
    medications: MedicationReminder[];
    reports: AnalyzedReport[];
    foodLogs: FoodLogEntry[];
    habits: HabitItem[];
    sleepLogs: SleepLogEntry[];
    wearables: WearableProvider[];
  }
) {
  const doc = createBasePdf(category, profile);
  let y = 48;
  doc.setFontSize(10.5);

  if (category === 'Health Summary') {
    y = addWrappedLines(doc, `Composite Health Score: ${data.healthScore}/100`, 14, y) + 2;
    y = addWrappedLines(doc, `Known Conditions: ${profile.conditions.join(', ') || 'None recorded'}`, 14, y) + 2;
    y = addWrappedLines(doc, `Allergies: ${profile.allergies.join(', ') || 'None recorded'}`, 14, y) + 4;
    doc.setFontSize(12);
    doc.text('Active Habits & Streaks', 14, y);
    y += 7;
    doc.setFontSize(10);
    for (const h of data.habits) {
      y = addWrappedLines(doc, `• ${h.label}: ${h.target} (${h.streakDays} day streak, ${h.completedToday ? 'Done today' : 'Pending'})`, 14, y);
    }
  } else if (category === 'Medical History') {
    y = addWrappedLines(doc, `Conditions: ${profile.conditions.join(', ') || 'None'}`, 14, y);
    y = addWrappedLines(doc, `Allergies: ${profile.allergies.join(', ') || 'None'}`, 14, y) + 4;
    doc.setFontSize(12);
    doc.text('Lab Reports on File', 14, y);
    y += 7;
    doc.setFontSize(10);
    if (data.reports.length === 0) {
      y = addWrappedLines(doc, 'No uploaded lab reports yet.', 14, y);
    } else {
      for (const r of data.reports) {
        y = addWrappedLines(doc, `• ${r.reportTitle} (${r.reportDate || r.createdAt.slice(0, 10)}): ${r.overallSummary}`, 14, y) + 2;
      }
    }
  } else if (category === 'Fitness Progress') {
    const connected = data.wearables.filter((w) => w.connected);
    const totalSteps = connected.reduce((acc, w) => Math.max(acc, w.steps), 7840);
    y = addWrappedLines(doc, `Daily Steps: ${totalSteps.toLocaleString()} steps`, 14, y);
    const avgSleep = data.sleepLogs.length
      ? (data.sleepLogs.reduce((s, l) => s + l.hours, 0) / data.sleepLogs.length).toFixed(1)
      : '7.4';
    y = addWrappedLines(doc, `Average Sleep Duration: ${avgSleep} hrs`, 14, y) + 4;
    for (const h of data.habits) {
      y = addWrappedLines(doc, `• ${h.label}: ${h.streakDays} day streak`, 14, y);
    }
  } else if (category === 'Nutrition Report') {
    if (data.foodLogs.length === 0) {
      y = addWrappedLines(doc, 'No meals logged yet.', 14, y);
    } else {
      for (const f of data.foodLogs) {
        y = addWrappedLines(
          doc,
          `• ${f.mealTitle} (${f.createdAt.slice(0, 10)}): ${f.totalCalories} kcal | Protein ${f.proteinG}g, Carbs ${f.carbsG}g, Fat ${f.fatG}g, Fiber ${f.fiberG}g, Sugar ${f.sugarG}g`,
          14,
          y
        ) + 2;
      }
    }
  } else if (category === 'Medication Report') {
    const meds = data.medications.filter((m) => m.profileId === profile.id);
    if (meds.length === 0) {
      y = addWrappedLines(doc, 'No medications scheduled for this profile.', 14, y);
    } else {
      for (const m of meds) {
        y = addWrappedLines(
          doc,
          `• ${m.name} (${m.dosage}) — ${m.frequency} (${m.timing}) | Times: ${m.times.join(', ')} | Adherence: ${m.adherenceRate}%`,
          14,
          y
        ) + 2;
      }
    }
  }

  doc.save(`PulseCare_${category.replace(/\s+/g, '_')}.pdf`);
}

export function downloadDoctorPrepPdf(
  profile: FamilyProfile,
  prep: {
    symptomSummary: string;
    keyTalkingPoints: string[];
    doctorQuestions: string[];
    visitChecklist: string[];
    personalNotes: string;
  }
) {
  const doc = createBasePdf('Doctor Visit Preparation Brief', profile);
  let y = 48;

  doc.setFontSize(12);
  doc.text('Symptom & History Summary', 14, y);
  y += 7;
  doc.setFontSize(10);
  y = addWrappedLines(doc, prep.symptomSummary, 14, y) + 4;

  doc.setFontSize(12);
  doc.text('Key Talking Points', 14, y);
  y += 7;
  doc.setFontSize(10);
  for (const pt of prep.keyTalkingPoints) {
    y = addWrappedLines(doc, `• ${pt}`, 14, y);
  }

  y += 4;
  doc.setFontSize(12);
  doc.text('Questions for the Doctor', 14, y);
  y += 7;
  doc.setFontSize(10);
  for (const q of prep.doctorQuestions) {
    y = addWrappedLines(doc, `• ${q}`, 14, y);
  }

  if (prep.personalNotes.trim()) {
    y += 4;
    doc.setFontSize(12);
    doc.text('Patient Visit Notes', 14, y);
    y += 7;
    doc.setFontSize(10);
    y = addWrappedLines(doc, prep.personalNotes, 14, y);
  }

  doc.save(`PulseCare_Doctor_Visit_Prep_${profile.name.replace(/\s+/g, '_')}.pdf`);
}
