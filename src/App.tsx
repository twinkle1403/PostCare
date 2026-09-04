import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import mammoth from "mammoth/mammoth.browser";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

type RiskLevel = "low" | "moderate" | "critical";
type PortalMode = "patient" | "staff";
type StaffRole = "Surgeon" | "Junior Doctor" | "Nurse" | "Coordinator";
type MessageAudience = "both" | "staff";

type Medication = {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  times: string[];
  instructions: string;
  startDate: string;
  endDate: string;
};

type DoseLog = {
  medicationId: string;
  time: string;
  takenAt?: string;
  status: "pending" | "taken" | "missed" | "skipped";
};

type SymptomReport = {
  id: string;
  timestamp: string;
  symptoms: string[];
  answers: Record<string, string>;
  riskLevel: RiskLevel;
  score: number;
  aiSummary: string;
  recommendedAction: string;
  escalated: boolean;
};

type Message = {
  id: string;
  from: "patient" | "team";
  author: string;
  text: string;
  timestamp: string;
  audience: MessageAudience;
  recipientIds: string[];
  priority?: "normal" | "urgent" | "critical";
  label?: string;
};

type StaffMember = {
  id: string;
  name: string;
  role: StaffRole;
  specialty?: string;
  avatar: string;
  onCall: boolean;
};

type Patient = {
  id: string;
  name: string;
  age: number;
  surgery: string;
  surgeryType: "cardiac" | "orthopedic" | "abdominal" | "spinal";
  disease: string;
  surgeryDate: string;
  riskLevel: RiskLevel;
  careStatus: string;
  assignedSurgeon: string;
  assignedJunior: string;
  assignedNurse: string;
  medications: Medication[];
  doseLogs: DoseLog[];
  symptomReports: SymptomReport[];
  messages: Message[];
  avatar: string;
  comorbidities: string[];
  prescriptionPlanner?: PrescriptionPlanner;
};

type PrescriptionPlanner = {
  id: string;
  sourceFileName: string;
  uploadedAt: string;
  confidence: number;
  extractedText: string;
  summary: string;
  warnings: string[];
  medications: Medication[];
};

type PlannerUploadState = {
  status: "idle" | "reading" | "parsing" | "saving" | "done" | "error";
  message: string;
};

const careTeam: StaffMember[] = [
  { id: "t1", name: "Dr. Evelyn Sharma", role: "Surgeon", specialty: "Cardiothoracic Surgery", avatar: "ES", onCall: true },
  { id: "t2", name: "Dr. Marcus Chen", role: "Surgeon", specialty: "Orthopedic Surgery", avatar: "MC", onCall: true },
  { id: "t3", name: "Dr. Priya Nair", role: "Junior Doctor", specialty: "Post-op Care", avatar: "PN", onCall: true },
  { id: "t4", name: "Dr. James Okoro", role: "Junior Doctor", specialty: "General Surgery", avatar: "JO", onCall: true },
  { id: "t5", name: "Nurse Alicia Gomez", role: "Nurse", avatar: "AG", onCall: true },
  { id: "t6", name: "Coordinator Samira Patel", role: "Coordinator", avatar: "SP", onCall: true },
  { id: "t7", name: "Dr. Anika Desai", role: "Surgeon", specialty: "General Surgery", avatar: "AD", onCall: false },
  { id: "t8", name: "Dr. Nina Brooks", role: "Junior Doctor", specialty: "Ward Follow-up", avatar: "NB", onCall: true },
  { id: "t9", name: "Nurse Hannah Li", role: "Nurse", avatar: "HL", onCall: true },
  { id: "t10", name: "Nurse Omar Hassan", role: "Nurse", avatar: "OH", onCall: false },
  { id: "t11", name: "Dr. Farid Rahman", role: "Surgeon", specialty: "Neurosurgery", avatar: "FR", onCall: false },
  { id: "t12", name: "Dr. Rebecca Mensah", role: "Junior Doctor", specialty: "Discharge Review", avatar: "RM", onCall: false },
];

const staffById = new Map(careTeam.map((member) => [member.id, member] as const));
const staffIdByName = new Map(careTeam.map((member) => [member.name, member.id] as const));

const todayStr = new Date().toISOString().slice(0, 10);

const makeDoseLogs = (meds: Medication[]): DoseLog[] =>
  meds.flatMap((med) =>
    med.times.map((time) => ({
      medicationId: med.id,
      time,
      status: Math.random() > 0.7 ? "taken" : "pending",
      takenAt: Math.random() > 0.7 ? `${todayStr}T${time}:00` : undefined,
    }))
  );

const unique = (items: string[]) => [...new Set(items.filter(Boolean))];

const id = () => `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const seedPatients: Patient[] = [
  {
    id: "p1",
    name: "Robert Hayes",
    age: 68,
    surgery: "CABG (Triple Bypass)",
    surgeryType: "cardiac",
    disease: "Coronary Artery Disease",
    surgeryDate: new Date(Date.now() - 5 * 86400000).toISOString(),
    riskLevel: "moderate",
    careStatus: "review pending",
    assignedSurgeon: "Dr. Evelyn Sharma",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "RH",
    comorbidities: ["Hypertension", "Type 2 Diabetes"],
    medications: [
      { id: "m1", name: "Aspirin", dosage: "81mg", frequency: "Once daily", times: ["08:00"], instructions: "Take with food", startDate: todayStr, endDate: "2026-06-01" },
      { id: "m2", name: "Metoprolol", dosage: "25mg", frequency: "Twice daily", times: ["08:00", "20:00"], instructions: "Do not skip", startDate: todayStr, endDate: "2026-06-01" },
      { id: "m3", name: "Atorvastatin", dosage: "40mg", frequency: "Once daily", times: ["21:00"], instructions: "Evening dose", startDate: todayStr, endDate: "2026-06-01" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [
      {
        id: "msg1",
        from: "team",
        author: "Nurse Alicia Gomez",
        text: "Hi Robert, how is your breathing today? Remember to use your incentive spirometer 10x/hour.",
        timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t5"],
        priority: "normal",
      },
      {
        id: "msg2",
        from: "patient",
        author: "Robert Hayes",
        text: "A bit tight this morning but better now. Walked to mailbox.",
        timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t5"],
        priority: "normal",
      },
    ],
  },
  {
    id: "p2",
    name: "Maria Santos",
    age: 54,
    surgery: "Total Knee Replacement (Left)",
    surgeryType: "orthopedic",
    disease: "Severe Osteoarthritis",
    surgeryDate: new Date(Date.now() - 3 * 86400000).toISOString(),
    riskLevel: "low",
    careStatus: "home recovery",
    assignedSurgeon: "Dr. Marcus Chen",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "MS",
    comorbidities: ["Obesity"],
    medications: [
      { id: "m4", name: "Apixaban", dosage: "2.5mg", frequency: "Twice daily", times: ["09:00", "21:00"], instructions: "Crucial for clot prevention", startDate: todayStr, endDate: "2026-05-15" },
      { id: "m5", name: "Acetaminophen", dosage: "1000mg", frequency: "Every 8h PRN", times: ["08:00", "16:00", "00:00"], instructions: "For pain, max 3g/day", startDate: todayStr, endDate: "2026-05-01" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [],
  },
  {
    id: "p3",
    name: "David Kim",
    age: 42,
    surgery: "Laparoscopic Cholecystectomy",
    surgeryType: "abdominal",
    disease: "Symptomatic Gallstones",
    surgeryDate: new Date(Date.now() - 2 * 86400000).toISOString(),
    riskLevel: "low",
    careStatus: "home recovery",
    assignedSurgeon: "Dr. Anika Desai",
    assignedJunior: "Dr. James Okoro",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "DK",
    comorbidities: [],
    medications: [
      { id: "m6", name: "Ibuprofen", dosage: "400mg", frequency: "Every 6h PRN", times: ["08:00", "14:00", "20:00"], instructions: "With food", startDate: todayStr, endDate: "2026-04-30" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [],
  },
  {
    id: "p4",
    name: "Helen Park",
    age: 71,
    surgery: "Aortic Valve Replacement",
    surgeryType: "cardiac",
    disease: "Aortic Stenosis",
    surgeryDate: new Date(Date.now() - 8 * 86400000).toISOString(),
    riskLevel: "critical",
    careStatus: "urgent escalation",
    assignedSurgeon: "Dr. Evelyn Sharma",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "HP",
    comorbidities: ["Atrial Fibrillation", "CKD stage 2"],
    medications: [
      { id: "m7", name: "Warfarin", dosage: "5mg", frequency: "Once daily", times: ["18:00"], instructions: "INR checks Mon/Thu", startDate: todayStr, endDate: "2026-08-01" },
      { id: "m8", name: "Furosemide", dosage: "20mg", frequency: "Once daily", times: ["08:00"], instructions: "Monitor weight", startDate: todayStr, endDate: "2026-06-01" },
    ],
    doseLogs: [],
    symptomReports: [
      {
        id: "sr1",
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        symptoms: ["shortness of breath", "leg swelling", "fatigue"],
        answers: { breath: "severe at rest", swelling: "both legs, pitting", chest: "no pain", fever: "no" },
        riskLevel: "critical",
        score: 7.5,
        aiSummary: "Post-cardiac surgery dyspnea with bilateral edema suggests possible heart failure exacerbation.",
        recommendedAction: "Immediate evaluation recommended. Care team notified. Do not drive yourself.",
        escalated: true,
      },
    ],
    messages: [
      {
        id: "msg3",
        from: "patient",
        author: "Helen Park",
        text: "I have nausea and a breathing issue after surgery. It feels worse when I lie down.",
        timestamp: new Date(Date.now() - 7400000).toISOString(),
        audience: "both",
        recipientIds: ["t1", "t3", "t5"],
        priority: "critical",
      },
      {
        id: "msg4",
        from: "team",
        author: "Dr. Priya Nair",
        text: "Critical situation flagged for Helen Park. Dr. Evelyn Sharma, please review immediately and advise on admission.",
        timestamp: new Date(Date.now() - 7000000).toISOString(),
        audience: "staff",
        recipientIds: ["t1"],
        priority: "critical",
        label: "Internal escalation",
      },
      {
        id: "msg5",
        from: "team",
        author: "Dr. Evelyn Sharma",
        text: "Helen, your symptoms are concerning. Please go to the ER now - the team has been alerted and you should not drive yourself.",
        timestamp: new Date(Date.now() - 6800000).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t5"],
        priority: "critical",
      },
    ],
  },
  {
    id: "p5",
    name: "Ahmed Zaman",
    age: 59,
    surgery: "Lumbar Spinal Fusion L4-L5",
    surgeryType: "spinal",
    disease: "Degenerative Disc Disease",
    surgeryDate: new Date(Date.now() - 6 * 86400000).toISOString(),
    riskLevel: "moderate",
    careStatus: "review pending",
    assignedSurgeon: "Dr. Marcus Chen",
    assignedJunior: "Dr. James Okoro",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "AZ",
    comorbidities: ["Hypertension"],
    medications: [
      { id: "m9", name: "Gabapentin", dosage: "300mg", frequency: "Three times daily", times: ["08:00", "14:00", "22:00"], instructions: "For nerve pain", startDate: todayStr, endDate: "2026-05-20" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [],
  },
  {
    id: "p7",
    name: "Farah Hussain",
    age: 63,
    surgery: "Mitral Valve Repair",
    surgeryType: "cardiac",
    disease: "Mitral Regurgitation",
    surgeryDate: new Date(Date.now() - 4 * 86400000).toISOString(),
    riskLevel: "moderate",
    careStatus: "review pending",
    assignedSurgeon: "Dr. Evelyn Sharma",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Hannah Li",
    avatar: "FH",
    comorbidities: ["Hypertension"],
    medications: [
      { id: "m11", name: "Aspirin", dosage: "81mg", frequency: "Once daily", times: ["08:00"], instructions: "Take with food", startDate: todayStr, endDate: "2026-06-01" },
      { id: "m12", name: "Bisoprolol", dosage: "5mg", frequency: "Once daily", times: ["09:00"], instructions: "Do not stop suddenly", startDate: todayStr, endDate: "2026-06-01" },
    ],
    doseLogs: [],
    symptomReports: [
      {
        id: "sr2",
        timestamp: new Date(Date.now() - 5400000).toISOString(),
        symptoms: ["nausea", "lightheadedness"],
        answers: { breath: "with activity", chest: "no", swelling: "mild ankle swelling", fever: "no" },
        riskLevel: "moderate",
        score: 3.5,
        aiSummary: "Symptoms match expected post-cardiac recovery concerns but there are no clear emergency red flags yet.",
        recommendedAction: "Junior doctor review today, symptom monitoring, and hospital visit if symptoms worsen.",
        escalated: false,
      },
    ],
    messages: [
      {
        id: "msg6",
        from: "patient",
        author: "Farah Hussain",
        text: "I feel a bit nauseous and dizzy when I stand up. Breathing is okay at rest.",
        timestamp: new Date(Date.now() - 5200000).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t5"],
        priority: "urgent",
      },
      {
        id: "msg7",
        from: "team",
        author: "Dr. Priya Nair",
        text: "Farah, please keep monitoring your breathing and come for an in-person check if the dizziness gets worse.",
        timestamp: new Date(Date.now() - 5000000).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t5"],
        priority: "normal",
      },
    ],
  },
  {
    id: "p8",
    name: "George Mensah",
    age: 48,
    surgery: "Total Hip Replacement",
    surgeryType: "orthopedic",
    disease: "Avascular Necrosis",
    surgeryDate: new Date(Date.now() - 7 * 86400000).toISOString(),
    riskLevel: "low",
    careStatus: "home recovery",
    assignedSurgeon: "Dr. Marcus Chen",
    assignedJunior: "Dr. Nina Brooks",
    assignedNurse: "Nurse Omar Hassan",
    avatar: "GM",
    comorbidities: ["Overweight"],
    medications: [
      { id: "m13", name: "Apixaban", dosage: "2.5mg", frequency: "Twice daily", times: ["08:00", "20:00"], instructions: "Blood clot prevention", startDate: todayStr, endDate: "2026-05-20" },
      { id: "m14", name: "Acetaminophen", dosage: "1000mg", frequency: "Every 8h PRN", times: ["08:00", "16:00", "00:00"], instructions: "Use as prescribed", startDate: todayStr, endDate: "2026-05-05" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [
      {
        id: "msg8",
        from: "patient",
        author: "George Mensah",
        text: "I can walk short distances, but the hip feels stiff after exercise.",
        timestamp: new Date(Date.now() - 4800000).toISOString(),
        audience: "both",
        recipientIds: ["t8", "t10"],
        priority: "normal",
      },
    ],
  },
  {
    id: "p9",
    name: "Sonia Iyer",
    age: 67,
    surgery: "Right Hemicolectomy",
    surgeryType: "abdominal",
    disease: "Colon Cancer",
    surgeryDate: new Date(Date.now() - 6 * 86400000).toISOString(),
    riskLevel: "critical",
    careStatus: "urgent escalation",
    assignedSurgeon: "Dr. Anika Desai",
    assignedJunior: "Dr. Rebecca Mensah",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "SI",
    comorbidities: ["Anemia"],
    medications: [
      { id: "m15", name: "Amoxicillin-Clavulanate", dosage: "875mg", frequency: "Twice daily", times: ["08:00", "20:00"], instructions: "Finish the full course", startDate: todayStr, endDate: "2026-04-30" },
      { id: "m16", name: "Ondansetron", dosage: "4mg", frequency: "Every 8h PRN", times: ["08:00", "16:00", "00:00"], instructions: "For nausea as prescribed", startDate: todayStr, endDate: "2026-04-28" },
    ],
    doseLogs: [],
    symptomReports: [
      {
        id: "sr3",
        timestamp: new Date(Date.now() - 3000000).toISOString(),
        symptoms: ["vomiting", "severe abdominal pain", "fever"],
        answers: { pain: "severe and worsening", vomit: "repeated", fever: "yes 102", wound: "red and draining" },
        riskLevel: "critical",
        score: 8,
        aiSummary: "Post-abdominal surgery vomiting with severe pain and fever is highly concerning for a surgical complication.",
        recommendedAction: "Immediate hospital evaluation and surgeon review are recommended. Do not wait at home.",
        escalated: true,
      },
    ],
    messages: [
      {
        id: "msg9",
        from: "patient",
        author: "Sonia Iyer",
        text: "I am vomiting again and my stomach pain is getting worse. I also have a fever.",
        timestamp: new Date(Date.now() - 2900000).toISOString(),
        audience: "both",
        recipientIds: ["t4", "t8", "t5", "t7"],
        priority: "critical",
      },
      {
        id: "msg10",
        from: "team",
        author: "Dr. Rebecca Mensah",
        text: "Sonia needs urgent review. Dr. Anika Desai, please advise whether she should be readmitted now.",
        timestamp: new Date(Date.now() - 2700000).toISOString(),
        audience: "staff",
        recipientIds: ["t7"],
        priority: "critical",
        label: "Internal escalation",
      },
    ],
  },
  {
    id: "p10",
    name: "Ethan Miller",
    age: 28,
    surgery: "Microdiscectomy",
    surgeryType: "spinal",
    disease: "Lumbar Disc Herniation",
    surgeryDate: new Date(Date.now() - 2 * 86400000).toISOString(),
    riskLevel: "low",
    careStatus: "home recovery",
    assignedSurgeon: "Dr. Farid Rahman",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Hannah Li",
    avatar: "EM",
    comorbidities: [],
    medications: [
      { id: "m17", name: "Gabapentin", dosage: "300mg", frequency: "Three times daily", times: ["08:00", "14:00", "22:00"], instructions: "For nerve pain", startDate: todayStr, endDate: "2026-05-10" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [
      {
        id: "msg11",
        from: "patient",
        author: "Ethan Miller",
        text: "I have some back pain when I stand, but my legs are moving normally.",
        timestamp: new Date(Date.now() - 2500000).toISOString(),
        audience: "both",
        recipientIds: ["t3", "t9"],
        priority: "normal",
      },
    ],
  },
  {
    id: "p6",
    name: "Lisa Tran",
    age: 36,
    surgery: "Appendectomy",
    surgeryType: "abdominal",
    disease: "Acute Appendicitis",
    surgeryDate: new Date(Date.now() - 1 * 86400000).toISOString(),
    riskLevel: "low",
    careStatus: "home recovery",
    assignedSurgeon: "Dr. Anika Desai",
    assignedJunior: "Dr. Priya Nair",
    assignedNurse: "Nurse Alicia Gomez",
    avatar: "LT",
    comorbidities: [],
    medications: [
      { id: "m10", name: "Cephalexin", dosage: "500mg", frequency: "Four times daily", times: ["06:00", "12:00", "18:00", "00:00"], instructions: "Finish full course", startDate: todayStr, endDate: "2026-04-25" },
    ],
    doseLogs: [],
    symptomReports: [],
    messages: [],
  },
].map((patient) => ({ ...patient, doseLogs: makeDoseLogs(patient.medications) })) as Patient[];

function mergePatientsWithSeed(saved: Patient[], seed: Patient[]) {
  const savedById = new Map(saved.map((patient) => [patient.id, patient] as const));
  const merged = seed.map((seedPatient) => {
    const savedPatient = savedById.get(seedPatient.id);
    if (!savedPatient) return seedPatient;

    return {
      ...seedPatient,
      ...savedPatient,
      medications: savedPatient.medications?.length ? savedPatient.medications : seedPatient.medications,
      doseLogs: savedPatient.doseLogs?.length ? savedPatient.doseLogs : seedPatient.doseLogs,
      messages: savedPatient.messages?.length ? savedPatient.messages : seedPatient.messages,
      symptomReports: savedPatient.symptomReports?.length ? savedPatient.symptomReports : seedPatient.symptomReports,
    };
  });

  const seedIds = new Set(seed.map((patient) => patient.id));
  const extraSaved = saved.filter((patient) => !seedIds.has(patient.id));
  return [...merged, ...extraSaved];
}

const knowledgeBase = {
  cardiac: {
    criticalSymptoms: [
      "chest pain",
      "pressure in chest",
      "shortness of breath at rest",
      "can't breathe",
      "fainting",
      "passed out",
      "irregular heartbeat",
      "racing heart",
      "coughing blood",
      "leg swelling sudden",
      "weight gain >2kg in day",
    ],
    moderateSymptoms: ["mild shortness of breath", "fatigue", "dizziness", "nausea", "poor appetite", "wound redness", "low grade fever"],
    followUps: [
      { key: "breath", question: "Is your shortness of breath happening at rest, or only with activity?", criticalIf: ["at rest", "lying flat"] },
      { key: "chest", question: "Are you having any chest pain, pressure, or tightness right now?", criticalIf: ["yes", "pressure", "tight"] },
      { key: "swelling", question: "Do you notice swelling in your legs, ankles, or feet?", criticalIf: ["both legs", "sudden", "pitting"] },
      { key: "heartbeat", question: "Is your heartbeat fast, irregular, or skipping?", criticalIf: ["irregular", "very fast", "racing"] },
      { key: "fever", question: "Do you have a fever over 101F (38.3C)?", criticalIf: ["yes", "101", "38"] },
    ],
    redFlags: "After heart surgery, call immediately for chest pain, severe shortness of breath, fainting, fast irregular heartbeat, or sudden leg swelling.",
  },
  orthopedic: {
    criticalSymptoms: ["chest pain", "shortness of breath", "calf pain", "calf swelling", "coughing blood", "fever >101.5", "wound opening", "severe uncontrolled pain", "numbness foot", "can't move toes"],
    moderateSymptoms: ["increased pain", "mild swelling", "wound drainage", "low fever", "stiffness", "nausea from pain meds"],
    followUps: [
      { key: "calf", question: "Do you have pain, warmth, or swelling in one calf?", criticalIf: ["yes", "swelling", "warm"] },
      { key: "breath", question: "Any chest pain or trouble breathing?", criticalIf: ["yes", "pain", "breath"] },
      { key: "wound", question: "Is your surgical wound red, hot, draining pus, or opened?", criticalIf: ["pus", "opened", "gap", "foul"] },
      { key: "fever", question: "Temperature over 101.5F?", criticalIf: ["yes", "101", "102"] },
      { key: "pain", question: "Is pain getting worse despite your prescribed medication?", criticalIf: ["worse", "uncontrolled", "10/10"] },
    ],
    redFlags: "Risk of blood clot: one-sided calf swelling, chest pain, or shortness of breath means ER now.",
  },
  abdominal: {
    criticalSymptoms: ["severe abdominal pain", "rigid belly", "persistent vomiting", "can't keep fluids down", "fever >101.5", "wound bursting", "black stools", "blood in vomit", "jaundice", "no gas or stool >3 days"],
    moderateSymptoms: ["mild nausea", "poor appetite", "loose stools", "low fever", "wound soreness", "bloating"],
    followUps: [
      { key: "pain", question: "Is abdominal pain severe, worsening, or is your belly hard?", criticalIf: ["severe", "hard", "rigid", "worse"] },
      { key: "vomit", question: "Are you vomiting repeatedly or unable to keep fluids down?", criticalIf: ["yes", "can't keep", "repeated"] },
      { key: "fever", question: "Fever over 101.5F or shaking chills?", criticalIf: ["yes", "chills"] },
      { key: "wound", question: "Is wound draining pus, opening, or very red?", criticalIf: ["pus", "open", "burst"] },
      { key: "bowel", question: "Have you passed gas or had a bowel movement since surgery?", criticalIf: ["no", "none", "3 days"] },
    ],
    redFlags: "After abdominal surgery: severe pain, persistent vomiting, high fever, or wound opening needs urgent review.",
  },
  spinal: {
    criticalSymptoms: ["new leg weakness", "can't move foot", "loss of bowel or bladder control", "numbness groin", "severe back pain uncontrolled", "fever >101.5", "wound drainage"],
    moderateSymptoms: ["tingling", "mild weakness", "muscle spasms", "constipation", "low fever"],
    followUps: [
      { key: "weakness", question: "Any new weakness, numbness in legs, or trouble walking?", criticalIf: ["yes", "weak", "can't lift"] },
      { key: "bladder", question: "Any trouble controlling urine or bowel movements?", criticalIf: ["yes", "incontinent", "can't"] },
      { key: "numbness", question: "Numbness in groin or inner thighs (saddle area)?", criticalIf: ["yes"] },
      { key: "fever", question: "Fever or wound redness/drainage?", criticalIf: ["yes", "drain"] },
      { key: "pain", question: "Is back pain suddenly much worse?", criticalIf: ["yes", "severe"] },
    ],
    redFlags: "Red flags after spine surgery: new leg weakness, loss of bladder/bowel control, or groin numbness is an emergency.",
  },
} as const;

function daysPostOp(surgeryDate: string) {
  return Math.floor((Date.now() - new Date(surgeryDate).getTime()) / 86400000);
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function normalizePatients(raw: any[]): Patient[] {
  return raw.map((patient) => ({
    ...patient,
    careStatus: patient.careStatus ?? (patient.riskLevel === "critical" ? "urgent escalation" : patient.riskLevel === "moderate" ? "review pending" : "home recovery"),
    assignedSurgeon: patient.assignedSurgeon ?? "Dr. Evelyn Sharma",
    assignedJunior: patient.assignedJunior ?? "Dr. Priya Nair",
    assignedNurse: patient.assignedNurse ?? "Nurse Alicia Gomez",
    messages: (patient.messages ?? []).map((message: any) => ({
      ...message,
      audience: message.audience ?? "both",
      recipientIds: message.recipientIds ?? (message.from === "patient" ? staffRecipientIds(patient as Patient, patient.riskLevel ?? "low") : []),
      priority: message.priority ?? "normal",
    })),
    doseLogs: (patient.doseLogs?.length ? patient.doseLogs : makeDoseLogs(patient.medications ?? [])).map((log: any) => ({
      ...log,
      status: log.status ?? "pending",
    })),
    symptomReports: patient.symptomReports ?? [],
  })) as Patient[];
}

function riskStyles(risk: RiskLevel) {
  return risk === "critical"
    ? "bg-rose-100 text-rose-700 ring-rose-200"
    : risk === "moderate"
      ? "bg-amber-100 text-amber-700 ring-amber-200"
      : "bg-emerald-100 text-emerald-700 ring-emerald-200";
}

function staffPatientsFor(member: StaffMember, patients: Patient[]) {
  if (member.role === "Surgeon") return patients.filter((patient) => patient.assignedSurgeon === member.name);
  if (member.role === "Junior Doctor") return patients.filter((patient) => patient.assignedJunior === member.name);
  if (member.role === "Nurse") return patients.filter((patient) => patient.assignedNurse === member.name);
  return patients;
}

function staffRecipientIds(patient: Patient, risk: RiskLevel) {
  const ids = [staffIdByName.get(patient.assignedJunior), staffIdByName.get(patient.assignedNurse)];
  if (risk === "critical") ids.push(staffIdByName.get(patient.assignedSurgeon));
  return unique(ids.filter(Boolean) as string[]);
}

function staffInboxFor(member: StaffMember, patients: Patient[]) {
  return patients
    .flatMap((patient) =>
      patient.messages
        .filter((message) => {
          const isPatientUpdate = message.from === "patient" && message.recipientIds.includes(member.id);
          const isInternalNote = message.from === "team" && message.audience === "staff" && message.recipientIds.includes(member.id);
          return isPatientUpdate || isInternalNote;
        })
        .map((message) => ({ patient, message }))
    )
    .sort((a, b) => new Date(b.message.timestamp).getTime() - new Date(a.message.timestamp).getTime());
}

function visibleThreadMessagesForStaff(member: StaffMember, patient: Patient) {
  return patient.messages.filter((message) => message.audience === "both" || (message.audience === "staff" && message.recipientIds.includes(member.id)));
}

function patientVisibleMessages(patient: Patient) {
  return patient.messages.filter((message) => message.audience === "both");
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86400000);
}

function formatDateISO(date: Date) {
  return date.toISOString().slice(0, 10);
}

function normalizeSpaces(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function to24HourTime(hours: number, minutes: number, meridiem?: string) {
  let hour = hours;
  const marker = meridiem?.toLowerCase();
  if (marker?.includes("p") && hour < 12) hour += 12;
  if (marker?.includes("a") && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function deriveTimesFromFrequency(frequency: string) {
  const lower = frequency.toLowerCase();
  if (/(four times|qid|every 6 hours|q6h)/.test(lower)) return ["06:00", "12:00", "18:00", "00:00"];
  if (/(three times|tid|every 8 hours|q8h)/.test(lower)) return ["08:00", "14:00", "22:00"];
  if (/(twice daily|bid|every 12 hours|q12h|two times)/.test(lower)) return ["08:00", "20:00"];
  if (/(at bedtime|nightly|every night)/.test(lower)) return ["22:00"];
  if (/(morning|once daily|daily|every day|od\b)/.test(lower)) return ["08:00"];
  if (/(as needed|prn)/.test(lower)) return ["08:00"];
  return ["08:00"];
}

function extractExplicitTimes(line: string) {
  const matches = [...line.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|am|pm)\b/gi)];
  return matches.map((match) => to24HourTime(Number(match[1]), Number(match[2] ?? 0), match[3]));
}

function detectDurationDays(line: string) {
  const lower = line.toLowerCase();
  const dayMatch = lower.match(/for\s+(\d+)\s+days?/i) ?? lower.match(/(\d+)\s+days?/i);
  if (dayMatch) return Number(dayMatch[1]);

  const weekMatch = lower.match(/for\s+(\d+)\s+weeks?/i) ?? lower.match(/(\d+)\s+weeks?/i);
  if (weekMatch) return Number(weekMatch[1]) * 7;

  const monthMatch = lower.match(/for\s+(\d+)\s+months?/i) ?? lower.match(/(\d+)\s+months?/i);
  if (monthMatch) return Number(monthMatch[1]) * 30;

  return 14;
}

function extractMedicationFromLine(line: string, index: number) {
  const cleaned = normalizeSpaces(
    line
      .replace(/^[\-•*\d.)\s]+/, "")
      .replace(/^(take|start|continue|use|apply|prescribed|rx|medication|tablet|capsule|pill)\b[:\s-]*/i, "")
  );

  if (!cleaned) return null;

  const doseMatch = cleaned.match(/^(.*?)\s+(\d+(?:\.\d+)?\s*(?:mg|g|mcg|µg|units?|iu))\b/i);
  if (!doseMatch) return null;

  const name = normalizeSpaces(doseMatch[1]).replace(/[,:;-]+$/, "");
  const dosage = normalizeSpaces(doseMatch[2]);
  const frequencyMatch = cleaned.match(/(once daily|twice daily|three times daily|four times daily|every \d+ hours?|q\d+h|bid|tid|qid|daily|nightly|at bedtime|as needed|prn)/i);
  const frequency = frequencyMatch?.[1] ?? (cleaned.toLowerCase().includes("prn") ? "As needed" : "Once daily");
  const explicitTimes = extractExplicitTimes(cleaned);
  const times = unique(explicitTimes.length ? explicitTimes : deriveTimesFromFrequency(frequency));
  const durationDays = detectDurationDays(cleaned);
  const instructionText = normalizeSpaces(
    cleaned
      .replace(doseMatch[0], "")
      .replace(/(once daily|twice daily|three times daily|four times daily|every \d+ hours?|q\d+h|bid|tid|qid|daily|nightly|at bedtime|as needed|prn)/gi, "")
      .replace(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|am|pm)\b/gi, "")
      .replace(/\bfor\s+\d+\s+(days?|weeks?|months?)\b/gi, "")
      .replace(/^[-:;,\s]+/, "")
  );

  return {
    id: `planner-${index}-${Date.now()}`,
    name,
    dosage,
    frequency: frequency === "As needed" ? "As needed" : frequency,
    times,
    instructions: instructionText || "Follow the instructions written in the prescription document",
    startDate: todayStr,
    endDate: formatDateISO(addDays(new Date(), durationDays)),
  } satisfies Medication;
}

async function extractPrescriptionText(file: File) {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  }

  if (fileName.endsWith(".pdf")) {
    const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item: any) => (typeof item?.str === "string" ? item.str : "")).join(" "));
    }
    return pages.join("\n");
  }

  return file.text();
}

function buildPrescriptionPlanner(fileName: string, extractedText: string) {
  const lines = extractedText
    .split(/\r?\n/)
    .map((line) => normalizeSpaces(line))
    .filter(Boolean);

  const medications = lines
    .map((line, index) => extractMedicationFromLine(line, index))
    .filter((medication): medication is Medication => Boolean(medication));

  const uniqueMedications = medications.filter((medication, index, items) => items.findIndex((item) => item.name.toLowerCase() === medication.name.toLowerCase() && item.dosage.toLowerCase() === medication.dosage.toLowerCase()) === index);
  const explicitTimingCount = uniqueMedications.filter((medication) => medication.times.length > 1 || /at|morning|night|bedtime/i.test(medication.frequency)).length;
  const confidence = Math.min(96, Math.max(44, 48 + uniqueMedications.length * 12 + explicitTimingCount * 6));
  const warnings = uniqueMedications.length === 0 ? ["No medication lines were confidently extracted. A clinician should review the uploaded document."] : [];
  const summary =
    uniqueMedications.length > 0
      ? `AI extracted ${uniqueMedications.length} prescription item${uniqueMedications.length === 1 ? "" : "s"} from ${fileName} and turned them into a day-by-day planner for the patient portal.`
      : `The uploaded document was read, but the AI could not safely build a medication schedule from the text alone.`;

  return {
    medications: uniqueMedications,
    confidence,
    warnings,
    summary,
  };
}

function actionTextForRisk(risk: RiskLevel) {
  if (risk === "critical") return "Seek immediate medical attention. Your care team has been notified and your surgeon will review urgently. Do not take extra medications on your own.";
  if (risk === "moderate") return "Contact your care team today. A junior doctor will review your case and decide whether you need an appointment or hospital visit. Do not change any medications on your own.";
  return "These symptoms can happen during recovery. Continue your prescribed plan, rest, and message the team if symptoms worsen.";
}

export default function App() {
  const [portal, setPortal] = useState<PortalMode>("patient");
  const basePatients = useMemo(() => normalizePatients(seedPatients), []);
  const [patients, setPatients] = useState<Patient[]>(() => {
    const saved = localStorage.getItem("recovercare-patients");
    if (!saved) return basePatients;
    try {
      return mergePatientsWithSeed(normalizePatients(JSON.parse(saved)), basePatients);
    } catch {
      return basePatients;
    }
  });
  const [selectedPatientId, setSelectedPatientId] = useState(basePatients[0].id);
  const [activeStaffId, setActiveStaffId] = useState("t3");
  const [chatInput, setChatInput] = useState("");
  const [patientDraft, setPatientDraft] = useState("");
  const [staffDraft, setStaffDraft] = useState("");
  const [aiMessages, setAiMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [triageState, setTriageState] = useState<"idle" | "asking" | "done">("idle");
  const [currentAnswers, setCurrentAnswers] = useState<Record<string, string>>({});
  const [currentSymptoms, setCurrentSymptoms] = useState<string[]>([]);
  const [followUpIndex, setFollowUpIndex] = useState(0);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const prescriptionUploadRef = useRef<HTMLInputElement>(null);
  const [plannerUploadState, setPlannerUploadState] = useState<PlannerUploadState>({ status: "idle", message: "" });

  useEffect(() => {
    localStorage.setItem("recovercare-patients", JSON.stringify(patients));
  }, [patients]);

  const selectedPatient = useMemo(() => patients.find((patient) => patient.id === selectedPatientId) ?? patients[0], [patients, selectedPatientId]);
  const activeStaff = useMemo(() => staffById.get(activeStaffId) ?? careTeam[2], [activeStaffId]);
  const activeStaffPatients = useMemo(() => staffPatientsFor(activeStaff, patients), [activeStaff, patients]);
  const activeStaffInbox = useMemo(() => staffInboxFor(activeStaff, patients), [activeStaff, patients]);
  const selectedPatientForStaff = useMemo(() => patients.find((patient) => patient.id === selectedPatientId) ?? activeStaffPatients[0] ?? patients[0], [patients, selectedPatientId, activeStaffPatients]);

  useEffect(() => {
    if (portal !== "staff") return;
    if (!activeStaffPatients.some((patient) => patient.id === selectedPatientId)) {
      setSelectedPatientId(activeStaffPatients[0]?.id ?? patients[0]?.id ?? selectedPatientId);
    }
  }, [portal, activeStaffPatients, patients, selectedPatientId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages]);

  useEffect(() => {
    setAiMessages([
      {
        role: "assistant",
        text: `Hi ${selectedPatient.name.split(" ")[0]}, I can help triage symptoms and route you to the right team member. I do not prescribe or change medications. What are you feeling today?`,
      },
    ]);
    setTriageState("idle");
    setCurrentAnswers({});
    setCurrentSymptoms([]);
    setFollowUpIndex(0);
    setPatientDraft("");
  }, [selectedPatientId]);

  const patchPatient = (patientId: string, updater: (patient: Patient) => Patient) => {
    setPatients((prev) => prev.map((patient) => (patient.id === patientId ? updater(patient) : patient)));
  };

  const addMessage = (patientId: string, message: Message) => {
    patchPatient(patientId, (patient) => ({ ...patient, messages: [...patient.messages, message] }));
  };

  const takeDose = (medicationId: string, time: string) => {
    patchPatient(selectedPatientId, (patient) => ({
      ...patient,
      doseLogs: patient.doseLogs.map((log) =>
        log.medicationId === medicationId && log.time === time ? { ...log, status: "taken", takenAt: new Date().toISOString() } : log
      ),
    }));
  };

  const resetTriage = () => {
    setAiMessages([
      {
        role: "assistant",
        text: `Hi ${selectedPatient.name.split(" ")[0]}, I can help triage symptoms and route you to the right team member. I do not prescribe or change medications. What are you feeling today?`,
      },
    ]);
    setTriageState("idle");
    setCurrentAnswers({});
    setCurrentSymptoms([]);
    setFollowUpIndex(0);
  };

  const askFollowUp = (index: number) => {
    const kb = knowledgeBase[selectedPatient.surgeryType];
    if (index >= kb.followUps.length) {
      analyzeTriage();
      return;
    }
    setAiMessages((messages) => [...messages, { role: "assistant", text: kb.followUps[index].question }]);
  };

  const startTriage = () => {
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    const lower = text.toLowerCase();
    const kb = knowledgeBase[selectedPatient.surgeryType];
    const immediateCritical = kb.criticalSymptoms.some((symptom) => lower.includes(symptom.split(" ")[0]));

    setAiMessages((messages) => [...messages, { role: "user", text }]);
    setChatInput("");
    setCurrentSymptoms([text]);

    setTimeout(() => {
      setAiMessages((messages) => [
        ...messages,
        {
          role: "assistant",
          text: immediateCritical
            ? "That sounds concerning after surgery, so I need to ask a few focused questions now. I will not suggest any medication changes."
            : "Thanks for sharing. I will ask a few surgery-specific questions to judge whether this is low, moderate, or critical risk.",
        },
      ]);
      setTriageState("asking");
      setFollowUpIndex(0);
      setTimeout(() => askFollowUp(0), 450);
    }, 350);
  };

  const answerFollowUp = (answer: string) => {
    const kb = knowledgeBase[selectedPatient.surgeryType];
    const currentQuestion = kb.followUps[followUpIndex];
    const nextAnswers = { ...currentAnswers, [currentQuestion.key]: answer };

    setCurrentAnswers(nextAnswers);
    setAiMessages((messages) => [...messages, { role: "user", text: answer }]);

    const nextIndex = followUpIndex + 1;
    setFollowUpIndex(nextIndex);
    setTimeout(() => askFollowUp(nextIndex), 350);
  };

  const analyzeTriage = () => {
    const kb = knowledgeBase[selectedPatient.surgeryType];
    const symptomText = currentSymptoms.join(" ").toLowerCase();

    let score = 0;
    let criticalHits = 0;
    let moderateHits = 0;

    kb.criticalSymptoms.forEach((symptom) => {
      if (symptomText.includes(symptom.split(" ")[0])) {
        score += 3;
        criticalHits += 1;
      }
    });

    kb.moderateSymptoms.forEach((symptom) => {
      if (symptomText.includes(symptom.split(" ")[0])) {
        score += 1.5;
        moderateHits += 1;
      }
    });

    Object.entries(currentAnswers).forEach(([key, answer]) => {
      const followUp = kb.followUps.find((item) => item.key === key);
      if (followUp && followUp.criticalIf.some((token) => answer.toLowerCase().includes(token))) {
        score += 2.5;
        criticalHits += 1;
      }
    });

    let risk: RiskLevel = "low";
    let action = actionTextForRisk("low");
    let escalated = false;

    if (score >= 6 || criticalHits >= 2) {
      risk = "critical";
      action = actionTextForRisk("critical");
      escalated = true;
    } else if (score >= 3 || criticalHits === 1 || moderateHits >= 2) {
      risk = "moderate";
      action = actionTextForRisk("moderate");
    }

    const report: SymptomReport = {
      id: `sr-${Date.now()}`,
      timestamp: new Date().toISOString(),
      symptoms: currentSymptoms,
      answers: currentAnswers,
      riskLevel: risk,
      score,
      aiSummary: `Based on ${selectedPatient.surgery.toLowerCase()}, the reported symptoms and follow-up answers suggest ${risk.toUpperCase()} risk. ${kb.redFlags}`,
      recommendedAction: action,
      escalated,
    };

    const patientMessage: Message = {
      id: id(),
      from: "team",
      author: "RecoverCare AI",
      text: `I reviewed your report and classified this as ${risk.toUpperCase()} risk. ${action}`,
      timestamp: new Date().toISOString(),
      audience: "both",
      recipientIds: [],
      priority: risk === "critical" ? "critical" : risk === "moderate" ? "urgent" : "normal",
      label: "AI triage",
    };

    const staffAlert: Message = {
      id: id(),
      from: "team",
      author: "RecoverCare AI",
      text: `AI triage for ${selectedPatient.name}: ${risk.toUpperCase()} risk. Symptoms: ${currentSymptoms.join(", ")}. Next step: ${action}`,
      timestamp: new Date().toISOString(),
      audience: "staff",
      recipientIds: staffRecipientIds(selectedPatient, risk),
      priority: risk === "critical" ? "critical" : risk === "moderate" ? "urgent" : "normal",
      label: "AI alert",
    };

    setPatients((prev) =>
      prev.map((patient) =>
        patient.id === selectedPatientId
          ? {
              ...patient,
              riskLevel: risk === "critical" ? "critical" : patient.riskLevel === "critical" ? "critical" : risk,
              careStatus: risk === "critical" ? "urgent escalation" : risk === "moderate" ? "review pending" : "home recovery",
              symptomReports: [report, ...patient.symptomReports].slice(0, 10),
              messages: [...patient.messages, patientMessage, staffAlert],
            }
          : patient
      )
    );

    setAiMessages((messages) => [
      ...messages,
      {
        role: "assistant",
        text: `Risk Assessment: ${risk.toUpperCase()}\n\n${report.aiSummary}\n\nRecommended next step:\n${action}\n\nImportant: I do not prescribe medications or adjust doses. Follow your surgeon's prescribed schedule exactly.`,
      },
    ]);
    setTriageState("done");
  };

  const sendPatientMessage = () => {
    if (!patientDraft.trim()) return;
    const message: Message = {
      id: id(),
      from: "patient",
      author: selectedPatient.name,
      text: patientDraft.trim(),
      timestamp: new Date().toISOString(),
      audience: "both",
      recipientIds: staffRecipientIds(selectedPatient, selectedPatient.riskLevel),
      priority: selectedPatient.riskLevel === "critical" ? "critical" : selectedPatient.riskLevel === "moderate" ? "urgent" : "normal",
    };

    addMessage(selectedPatientId, message);
    setPatientDraft("");
  };

  const sendPatientReply = (text: string) => {
    if (!text.trim()) return;
    const message: Message = {
      id: id(),
      from: "team",
      author: activeStaff.name,
      text: text.trim(),
      timestamp: new Date().toISOString(),
      audience: "both",
      recipientIds: [],
      priority: selectedPatientForStaff.riskLevel === "critical" ? "critical" : "normal",
    };

    addMessage(selectedPatientForStaff.id, message);
  };

  const sendInternalNote = (recipientIds: string[], text: string) => {
    if (!text.trim()) return;
    const note: Message = {
      id: id(),
      from: "team",
      author: activeStaff.name,
      text: text.trim(),
      timestamp: new Date().toISOString(),
      audience: "staff",
      recipientIds: unique(recipientIds),
      priority: selectedPatientForStaff.riskLevel === "critical" ? "critical" : "urgent",
      label: "Internal note",
    };

    addMessage(selectedPatientForStaff.id, note);
  };

  const requestHospitalReview = () => {
    const messageText = `Please come to the hospital for an in-person review today. Bring your medication list and do not drive yourself if you feel weak or breathless.`;
    sendPatientReply(messageText);
    sendInternalNote([staffIdByName.get(selectedPatientForStaff.assignedJunior) ?? "", staffIdByName.get(selectedPatientForStaff.assignedSurgeon) ?? ""], `Hospital review requested for ${selectedPatientForStaff.name}. Please arrange the earliest appointment and coordinate transport if needed.`);
    patchPatient(selectedPatientForStaff.id, (patient) => ({ ...patient, careStatus: "appointment requested" }));
  };

  const notifySurgeon = () => {
    const surgeonId = staffIdByName.get(selectedPatientForStaff.assignedSurgeon);
    if (!surgeonId) return;
    sendInternalNote([surgeonId], staffDraft.trim() || `Critical escalation for ${selectedPatientForStaff.name}. Please review the latest report.`);
  };

  const shareWithTeam = () => {
    const recipientIds = unique([
      staffIdByName.get(selectedPatientForStaff.assignedJunior),
      staffIdByName.get(selectedPatientForStaff.assignedNurse),
      staffIdByName.get(selectedPatientForStaff.assignedSurgeon),
    ].filter(Boolean) as string[]);
    sendInternalNote(recipientIds, staffDraft.trim() || `Please review ${selectedPatientForStaff.name}'s latest status and message back with guidance.`);
  };

  const openPrescriptionUpload = () => {
    prescriptionUploadRef.current?.click();
  };

  const handlePrescriptionUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPlannerUploadState({ status: "reading", message: `Reading ${file.name}...` });

    try {
      const extractedText = await extractPrescriptionText(file);
      setPlannerUploadState({ status: "parsing", message: "AI is analyzing the prescription document..." });

      const parsed = buildPrescriptionPlanner(file.name, extractedText);
      const planner: PrescriptionPlanner = {
        id: `planner-${Date.now()}`,
        sourceFileName: file.name,
        uploadedAt: new Date().toISOString(),
        confidence: parsed.confidence,
        extractedText,
        summary: parsed.summary,
        warnings: parsed.warnings,
        medications: parsed.medications,
      };

      setPlannerUploadState({ status: "saving", message: "Saving the generated planner to the patient portal..." });

      patchPatient(selectedPatientForStaff.id, (patient) => {
        const medications = planner.medications.length ? planner.medications : patient.medications;
        const doseLogs = planner.medications.length ? makeDoseLogs(medications) : patient.doseLogs;
        const routedRecipients = unique([
          staffIdByName.get(patient.assignedJunior),
          staffIdByName.get(patient.assignedNurse),
          staffIdByName.get(patient.assignedSurgeon),
        ].filter(Boolean) as string[]);

        const patientNotice: Message = {
          id: id(),
          from: "team",
          author: activeStaff.name,
          text: `Your prescription planner has been updated from ${file.name}. The care team should confirm any unclear items before you follow it at home.`,
          timestamp: new Date().toISOString(),
          audience: "both",
          recipientIds: routedRecipients,
          priority: "normal",
          label: "Prescription planner updated",
        };

        const staffNotice: Message = {
          id: id(),
          from: "team",
          author: activeStaff.name,
          text: `Prescription planner uploaded from ${file.name}. AI extracted ${planner.medications.length} medication item${planner.medications.length === 1 ? "" : "s"}. Please review the planner with the care team before final use.`,
          timestamp: new Date().toISOString(),
          audience: "staff",
          recipientIds: routedRecipients,
          priority: parsed.warnings.length ? "urgent" : "normal",
          label: "Prescription planner",
        };

        return {
          ...patient,
          medications,
          doseLogs,
          careStatus: planner.medications.length ? "prescription planner updated" : patient.careStatus,
          prescriptionPlanner: planner,
          messages: [...patient.messages, patientNotice, staffNotice],
        };
      });

      setPlannerUploadState({
        status: "done",
        message: parsed.warnings.length ? "Planner generated with review warnings. The care team should verify the details before use." : "Planner generated successfully and is now visible in the patient portal.",
      });
    } catch (error) {
      setPlannerUploadState({
        status: "error",
        message: error instanceof Error ? error.message : "Could not read that file. Please upload a .docx, .pdf, .txt, .md, .csv, or .json document.",
      });
    }
  };

  const selectedPatientThreadMessages = portal === "patient" ? patientVisibleMessages(selectedPatient) : visibleThreadMessagesForStaff(activeStaff, selectedPatientForStaff);
  const selectedPatientMedicationPlan = selectedPatient.prescriptionPlanner?.medications?.length ? selectedPatient.prescriptionPlanner.medications : selectedPatient.medications;
  const selectedPatientPlanner = selectedPatient.prescriptionPlanner;
  const patientMedicationAdherence = useMemo(() => {
    const taken = selectedPatient.doseLogs.filter((log) => log.status === "taken").length;
    return selectedPatient.doseLogs.length ? Math.round((taken / selectedPatient.doseLogs.length) * 100) : 0;
  }, [selectedPatient]);

  const staffMedicationAdherence = useMemo(() => {
    const logs = selectedPatientForStaff.doseLogs;
    const taken = logs.filter((log) => log.status === "taken").length;
    return logs.length ? Math.round((taken / logs.length) * 100) : 0;
  }, [selectedPatientForStaff]);

  const nextDose = useMemo(() => {
    const now = new Date();
    return selectedPatient.doseLogs
      .filter((dose) => dose.status === "pending")
      .map((dose) => ({ ...dose, when: new Date(`${todayStr}T${dose.time}:00`) }))
      .sort((a, b) => a.when.getTime() - b.when.getTime())
      .find((dose) => dose.when.getTime() > now.getTime() - 3600000);
  }, [selectedPatient]);

  const staffInboxCount = activeStaffInbox.length;
  const criticalCount = activeStaffPatients.filter((patient) => patient.riskLevel === "critical").length;
  const appointmentCount = activeStaffPatients.filter((patient) => patient.careStatus.includes("appointment") || patient.careStatus.includes("escalation")).length;

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-md shadow-teal-200">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </div>
            <div>
              <div className="text-[17px] font-semibold tracking-tight">RecoverCare</div>
              <div className="-mt-1 text-[11px] text-slate-500">Post-Surgical Recovery Platform</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1">
              <button onClick={() => setPortal("patient")} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${portal === "patient" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                Patient Portal
              </button>
              <button onClick={() => setPortal("staff")} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${portal === "staff" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                Individual Staff Portals
              </button>
            </div>

            {portal === "patient" ? (
              <select value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm outline-none focus:ring-2 focus:ring-teal-500">
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name} - {patient.surgery}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {careTeam.map((member) => (
                  <button key={member.id} onClick={() => setActiveStaffId(member.id)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${activeStaffId === member.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
                    <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold ${activeStaffId === member.id ? "bg-white/15 text-white" : "bg-slate-100 text-slate-700"}`}>{member.avatar}</span>
                    <span className="hidden sm:inline">{member.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {portal === "patient" ? (
          <div className="grid gap-6 xl:grid-cols-12">
            <section className="space-y-6 xl:col-span-4">
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-slate-500">Recovery Day</div>
                    <div className="mt-1 text-3xl font-semibold">{daysPostOp(selectedPatient.surgeryDate)}</div>
                    <div className="text-sm text-slate-600">Post {selectedPatient.surgery}</div>
                  </div>
                  <div className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ring-1 ${riskStyles(selectedPatient.riskLevel)}`}>
                    {selectedPatient.riskLevel} risk
                  </div>
                </div>
                <div className="mt-4 text-sm text-slate-600">
                  <div className="font-medium text-slate-900">Care status</div>
                  <div className="mt-1">{selectedPatient.careStatus}</div>
                </div>
                <div className="mt-4 flex items-center gap-3 text-sm">
                  <div className="flex -space-x-2">
                    {careTeam.slice(0, 3).map((member) => (
                      <div key={member.id} className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-slate-900 text-[11px] font-semibold text-white">
                        {member.avatar}
                      </div>
                    ))}
                  </div>
                  <div className="text-slate-600">
                    {selectedPatient.assignedSurgeon} - {selectedPatient.assignedJunior} - {selectedPatient.assignedNurse}
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="text-xs uppercase tracking-wider text-slate-500">Medication adherence today</div>
                  <div className="text-xs text-slate-500">{patientMedicationAdherence}%</div>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all" style={{ width: `${patientMedicationAdherence}%` }} />
                </div>
                <div className="mt-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm text-slate-500">Next dose</div>
                    <div className="text-base font-medium">{nextDose ? `${formatTime(nextDose.time)} - ${selectedPatientMedicationPlan.find((med) => med.id === nextDose.medicationId)?.name ?? selectedPatient.medications.find((med) => med.id === nextDose.medicationId)?.name}` : "All done for today"}</div>
                  </div>
                  <button onClick={() => document.getElementById("patient-meds")?.scrollIntoView({ behavior: "smooth" })} className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-black">
                    View schedule
                  </button>
                </div>
              </div>

              {selectedPatientPlanner && (
                <div className="rounded-[24px] border border-teal-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs uppercase tracking-wider text-teal-700">Prescription Planner</div>
                      <h3 className="mt-1 text-[15px] font-semibold">Uploaded document to home recovery plan</h3>
                    </div>
                    <div className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-medium text-teal-700">AI confidence {selectedPatientPlanner.confidence}%</div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{selectedPatientPlanner.summary}</p>
                  <div className="mt-3 text-xs text-slate-500">Source file: {selectedPatientPlanner.sourceFileName} - uploaded {formatTimestamp(selectedPatientPlanner.uploadedAt)}</div>
                  {selectedPatientPlanner.warnings.length > 0 && (
                    <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      {selectedPatientPlanner.warnings[0]}
                    </div>
                  )}
                </div>
              )}

              <div id="patient-meds" className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold">Today's Medication Schedule</h3>
                  <span className="text-xs text-slate-500">{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
                </div>
                <div className="mt-4 space-y-3">
                  {selectedPatientMedicationPlan.flatMap((medication) =>
                    medication.times.map((time) => {
                      const log = selectedPatient.doseLogs.find((dose) => dose.medicationId === medication.id && dose.time === time)!;
                      const taken = log.status === "taken";
                      return (
                        <div key={`${medication.id}-${time}`} className="flex items-center justify-between rounded-2xl border border-slate-200 p-3.5">
                          <div className="flex items-center gap-3">
                            <div className={`grid h-10 w-10 place-items-center rounded-xl ${taken ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 8v8M8 12h8" />
                              </svg>
                            </div>
                            <div>
                              <div className="text-sm font-medium">
                                {medication.name} <span className="font-normal text-slate-500">{medication.dosage}</span>
                              </div>
                              <div className="text-xs text-slate-500">
                                {formatTime(time)} - {medication.instructions}
                              </div>
                            </div>
                          </div>
                          {taken ? (
                            <span className="text-xs font-medium text-emerald-700">Taken</span>
                          ) : (
                            <button onClick={() => takeDose(medication.id, time)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">
                              Mark taken
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-slate-500">Take medications exactly as prescribed. If you miss a dose, do not double up. Message the care team for guidance - do not adjust on your own.</p>
              </div>

              <div className="rounded-[24px] border border-teal-200 bg-gradient-to-br from-teal-50 to-cyan-50 p-5 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-teal-700">AI Safety Notice</div>
                <p className="mt-2 text-sm leading-relaxed text-teal-900">
                  RecoverCare AI helps triage symptoms and routes you to the right team member. It never prescribes or changes medications. For emergencies, call your local emergency number.
                </p>
              </div>
            </section>

            <section className="xl:col-span-5">
              <div className="flex h-[720px] flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-white">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z" />
                        <circle cx="12" cy="9" r="2.5" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-[15px] font-semibold">AI Symptom Assistant</div>
                      <div className="text-xs text-slate-500">Risk stratification - no medication advice</div>
                    </div>
                  </div>
                  <div className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${triageState === "done" ? "bg-emerald-100 text-emerald-700" : triageState === "asking" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                    {triageState === "idle" ? "Ready" : triageState === "asking" ? "Assessing" : "Completed"}
                  </div>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  {aiMessages.map((message, index) => (
                    <div key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] whitespace-pre-wrap rounded-[18px] px-4 py-3 text-[14px] leading-relaxed shadow-sm ${message.role === "user" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"}`}>
                        {message.text}
                      </div>
                    </div>
                  ))}
                  {triageState === "asking" && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {["Yes", "No", "Mild", "Severe", "At rest", "With activity"].map((option) => (
                        <button key={option} onClick={() => answerFollowUp(option)} className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-sm hover:bg-slate-50">
                          {option}
                        </button>
                      ))}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="border-t border-slate-200 p-3">
                  <div className="flex items-center gap-2">
                    <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} onKeyDown={(event) => event.key === "Enter" && startTriage()} placeholder={triageState === "idle" ? "Describe your symptom, e.g. nausea and shortness of breath" : "Answer the questions above"} disabled={triageState !== "idle"} className="flex-1 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-[14px] outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100" />
                    <button onClick={startTriage} disabled={triageState !== "idle" || !chatInput.trim()} className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-900 text-white disabled:opacity-40">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                      </svg>
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between px-1">
                    <p className="text-[11px] text-slate-500">AI uses your surgery type to ask relevant questions and categorise risk. It does not diagnose.</p>
                    <button onClick={resetTriage} className="text-[11px] font-medium text-slate-600 hover:text-slate-900">
                      Reset
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="xl:col-span-3">
              <div className="flex h-[720px] flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <div className="text-[15px] font-semibold">Care Team Messages</div>
                  <div className="text-xs text-slate-500">Your messages are routed to the assigned team. Critical alerts reach the surgeon.</div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                  {selectedPatientThreadMessages.map((message) => (
                    <div key={message.id} className={`rounded-2xl border p-3 ${message.from === "patient" ? "border-slate-200 bg-slate-50" : "border-teal-200 bg-teal-50/60"}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs font-medium text-slate-700">{message.author}</div>
                        <div className="text-[11px] text-slate-500">{formatTimestamp(message.timestamp)}</div>
                      </div>
                      <div className="mt-1 text-[13px] leading-snug text-slate-800">{message.text}</div>
                      {message.label && <div className="mt-1.5 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">{message.label}</div>}
                    </div>
                  ))}
                  {selectedPatientThreadMessages.length === 0 && (
                    <div className="grid h-full place-items-center text-center">
                      <div>
                        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15a4 4 0 0 1-4 4H7l-4 4V5a2 2 0 0 1 2-2h10a4 4 0 0 1 4 4z" />
                          </svg>
                        </div>
                        <p className="mt-3 text-sm text-slate-600">Message your team anytime. They respond during clinic hours, and critical alerts go immediately.</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 p-3">
                  <textarea value={patientDraft} onChange={(event) => setPatientDraft(event.target.value)} placeholder="Message your assigned team..." className="min-h-24 w-full rounded-2xl border border-slate-300 px-4 py-3 text-[14px] outline-none focus:ring-2 focus:ring-teal-500" />
                  <button onClick={sendPatientMessage} className="mt-2 w-full rounded-2xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700">
                    Send to team
                  </button>
                </div>
              </div>
            </section>

            {selectedPatient.symptomReports.length > 0 && (
              <div className="xl:col-span-12 rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-[15px] font-semibold">Recent AI Triage History</h3>
                <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {selectedPatient.symptomReports.slice(0, 4).map((report) => (
                    <div key={report.id} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs text-slate-500">{formatTimestamp(report.timestamp)}</div>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${report.riskLevel === "critical" ? "bg-rose-100 text-rose-700" : report.riskLevel === "moderate" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                          {report.riskLevel}
                        </span>
                      </div>
                      <div className="mt-2 text-sm">{report.symptoms.join(", ")}</div>
                      <div className="mt-1 text-xs text-slate-600 line-clamp-3">{report.aiSummary}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-slate-500">My patients</div>
                <div className="mt-1 text-3xl font-semibold">{activeStaffPatients.length}</div>
                <div className="mt-1 text-xs text-slate-500">{activeStaff.role} portal</div>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-slate-500">Critical</div>
                <div className="mt-1 text-3xl font-semibold text-rose-600">{criticalCount}</div>
                <div className="mt-1 text-xs text-slate-500">Require surgeon review</div>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-slate-500">Incoming messages</div>
                <div className="mt-1 text-3xl font-semibold text-teal-600">{staffInboxCount}</div>
                <div className="mt-1 text-xs text-slate-500">Patient updates and internal notes</div>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-slate-500">Review requests</div>
                <div className="mt-1 text-3xl font-semibold text-amber-600">{appointmentCount}</div>
                <div className="mt-1 text-xs text-slate-500">Need appointment or call-back</div>
              </div>
            </div>

            <div className="grid gap-6 xl:grid-cols-12">
              <section className="xl:col-span-4 space-y-6">
                <div className="rounded-[24px] border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-[15px] font-semibold">My Patient Roster</h2>
                    <div className="text-xs text-slate-500">Assigned only</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {activeStaffPatients.map((patient) => {
                      const inboxCountForPatient = activeStaffInbox.filter((entry) => entry.patient.id === patient.id).length;
                      return (
                        <button key={patient.id} onClick={() => setSelectedPatientId(patient.id)} className={`flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-slate-50 ${selectedPatientId === patient.id ? "bg-slate-50" : ""}`}>
                          <div className="flex items-center gap-3">
                            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-sm font-semibold text-white">{patient.avatar}</div>
                            <div>
                              <div className="text-sm font-medium">{patient.name} <span className="font-normal text-slate-500">- {patient.age}</span></div>
                              <div className="text-xs text-slate-500">{patient.surgery} - Day {daysPostOp(patient.surgeryDate)} - {patient.careStatus}</div>
                              <div className="mt-1 text-[11px] text-slate-500">{inboxCountForPatient} message{inboxCountForPatient === 1 ? "" : "s"} waiting</div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ${riskStyles(patient.riskLevel)}`}>{patient.riskLevel}</span>
                            {patient.symptomReports[0]?.escalated && <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-semibold">Portal Access</h3>
                    <span className="text-xs text-slate-500">Each clinician has a separate view</span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {careTeam.map((member) => (
                      <button key={member.id} onClick={() => setActiveStaffId(member.id)} className={`flex w-full items-center justify-between rounded-2xl border px-3 py-2.5 text-left ${activeStaffId === member.id ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50"}`}>
                        <div className="flex items-center gap-2.5">
                          <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-xs font-semibold text-white">{member.avatar}</div>
                          <div>
                            <div className="text-sm font-medium leading-tight">{member.name}</div>
                            <div className="text-xs text-slate-500">{member.role}{member.specialty ? ` - ${member.specialty}` : ""}</div>
                          </div>
                        </div>
                        <span className={`h-2.5 w-2.5 rounded-full ${member.onCall ? "bg-emerald-500" : "bg-slate-300"}`} />
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="xl:col-span-5 space-y-6">
                <div className="rounded-[28px] border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-900 text-base font-semibold text-white">{selectedPatientForStaff.avatar}</div>
                      <div>
                        <div className="text-[17px] font-semibold leading-tight">{selectedPatientForStaff.name} - {selectedPatientForStaff.surgery}</div>
                        <div className="text-xs text-slate-500">{selectedPatientForStaff.disease} - {selectedPatientForStaff.comorbidities.join(", ") || "No comorbidities"} - POD {daysPostOp(selectedPatientForStaff.surgeryDate)}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => patchPatient(selectedPatientForStaff.id, (patient) => ({ ...patient, riskLevel: "low", careStatus: "routine follow-up" }))} className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100">
                        Mark low
                      </button>
                      <button onClick={() => patchPatient(selectedPatientForStaff.id, (patient) => ({ ...patient, riskLevel: "moderate", careStatus: "review pending" }))} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100">
                        Mark moderate
                      </button>
                      <button onClick={() => patchPatient(selectedPatientForStaff.id, (patient) => ({ ...patient, riskLevel: "critical", careStatus: "urgent escalation" }))} className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">
                        Escalate critical
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-6 p-6 md:grid-cols-5">
                    <div className="md:col-span-3 space-y-5">
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-semibold">Latest AI triage</h4>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${selectedPatientForStaff.riskLevel === "critical" ? "bg-rose-100 text-rose-700" : selectedPatientForStaff.riskLevel === "moderate" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                            {selectedPatientForStaff.riskLevel}
                          </span>
                        </div>
                        {selectedPatientForStaff.symptomReports[0] ? (
                          <>
                            <div className="mt-2 text-xs text-slate-600">{formatTimestamp(selectedPatientForStaff.symptomReports[0].timestamp)}</div>
                            <p className="mt-2 text-sm leading-relaxed">{selectedPatientForStaff.symptomReports[0].aiSummary}</p>
                            <p className="mt-2 text-xs text-slate-700">
                              <strong>AI recommended:</strong> {selectedPatientForStaff.symptomReports[0].recommendedAction}
                            </p>
                          </>
                        ) : (
                          <p className="mt-2 text-sm text-slate-500">No symptom reports yet.</p>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 p-4">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-semibold">Medication adherence</h4>
                            <div className="text-xs text-slate-500">{staffMedicationAdherence}%</div>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-teal-500" style={{ width: `${staffMedicationAdherence}%` }} />
                          </div>
                          <div className="mt-2 text-[11px] text-slate-500">{selectedPatientForStaff.medications.map((medication) => medication.times.map(formatTime).join(", ")).join(" - ")}</div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 p-4">
                          <h4 className="text-sm font-semibold">Assigned team</h4>
                          <div className="mt-2 space-y-1 text-xs text-slate-600">
                            <div>Surgeon: {selectedPatientForStaff.assignedSurgeon}</div>
                            <div>Junior doctor: {selectedPatientForStaff.assignedJunior}</div>
                            <div>Nurse: {selectedPatientForStaff.assignedNurse}</div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 p-4">
                        <h4 className="text-sm font-semibold">Reply to patient</h4>
                        <textarea value={patientDraft} onChange={(event) => setPatientDraft(event.target.value)} placeholder="Send guidance to the patient. Do not recommend extra medications or dose changes." className="mt-2 min-h-24 w-full rounded-2xl border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500" />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button onClick={() => { sendPatientReply(patientDraft); setPatientDraft(""); }} className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-black">
                            Send to patient
                          </button>
                          <button onClick={requestHospitalReview} className="rounded-xl border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50">
                            Request hospital visit
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-slate-500">This portal is staff-specific. The selected doctor, nurse, or surgeon only sees patients assigned to them plus the messages routed to them.</p>
                      </div>

                      <div className="rounded-2xl border border-slate-200 p-4">
                        <h4 className="text-sm font-semibold">Internal team note</h4>
                        <textarea value={staffDraft} onChange={(event) => setStaffDraft(event.target.value)} placeholder="Write an internal handoff note for the other team members." className="mt-2 min-h-24 w-full rounded-2xl border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500" />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button onClick={() => { notifySurgeon(); setStaffDraft(""); }} className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700">
                            Notify surgeon
                          </button>
                          <button onClick={() => { shareWithTeam(); setStaffDraft(""); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">
                            Share with team
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-slate-500">Internal notes stay within staff portals and do not appear in the patient view.</p>
                      </div>

                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="text-sm font-semibold">Prescription Planner Upload</h4>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Upload a prescription document and the AI will read it, structure the medication schedule, and show the result in the patient portal. It does not add new medication advice.</p>
                          </div>
                          <button onClick={openPrescriptionUpload} className="rounded-xl bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700">
                            Upload file
                          </button>
                        </div>
                        <input ref={prescriptionUploadRef} type="file" accept=".docx,.pdf,.txt,.md,.csv,.json" className="hidden" onChange={handlePrescriptionUpload} />
                        <div className={`mt-3 rounded-2xl border px-3 py-2 text-[12px] ${plannerUploadState.status === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : plannerUploadState.status === "done" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                          {plannerUploadState.message || "No prescription file uploaded yet."}
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <h4 className="text-sm font-semibold">Conversation visible to {activeStaff.name}</h4>
                      <div className="mt-2 flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200">
                        <div className="flex-1 space-y-2 overflow-y-auto p-3">
                          {visibleThreadMessagesForStaff(activeStaff, selectedPatientForStaff).map((message) => (
                            <div key={message.id} className={`rounded-xl px-3 py-2 text-[13px] ${message.from === "patient" ? "bg-slate-100" : message.audience === "staff" ? "bg-rose-50 text-rose-900" : "bg-teal-600 text-white"}`}>
                              <div className="flex justify-between gap-2">
                                <span className="font-medium">{message.author}</span>
                                <span className="text-[11px] opacity-70">{formatTimestamp(message.timestamp)}</span>
                              </div>
                              <div className="mt-0.5 leading-snug">{message.text}</div>
                              {message.label && <div className="mt-1 text-[10px] uppercase tracking-wide opacity-70">{message.label}</div>}
                            </div>
                          ))}
                        </div>
                        <div className="border-t border-slate-200 p-2">
                          <p className="px-1 pb-2 text-[10px] text-slate-500">Patient messages are routed into this portal. Internal notes only show here and on the recipient staff portal.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="xl:col-span-3">
                <div className="rounded-[28px] border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <div className="text-[15px] font-semibold">My Inbox</div>
                    <div className="text-xs text-slate-500">Messages from patients and internal team escalations</div>
                  </div>

                  <div className="max-h-[720px] space-y-3 overflow-y-auto p-4">
                    {activeStaffInbox.map(({ patient, message }) => (
                      <button key={message.id} onClick={() => setSelectedPatientId(patient.id)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-slate-300 hover:bg-white">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium">{patient.name}</div>
                            <div className="text-[11px] text-slate-500">{patient.surgery} - {message.from === "patient" ? "Patient update" : message.label || "Internal note"}</div>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${message.priority === "critical" ? "bg-rose-100 text-rose-700" : message.priority === "urgent" ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-700"}`}>
                            {message.priority ?? "normal"}
                          </span>
                        </div>
                        <div className="mt-2 line-clamp-3 text-[13px] leading-snug text-slate-700">{message.text}</div>
                        <div className="mt-2 text-[11px] text-slate-500">{formatTimestamp(message.timestamp)}</div>
                      </button>
                    ))}
                    {activeStaffInbox.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">No new messages for this portal.</div>}
                  </div>
                </div>

                <div className="mt-6 rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-[15px] font-semibold">Portal Scope</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {activeStaff.role === "Surgeon"
                      ? "This surgeon portal only shows the surgeon's assigned patients, internal escalations, and patient messages routed to the surgeon."
                      : activeStaff.role === "Junior Doctor"
                        ? "This junior doctor portal shows assigned low and moderate risk patients, incoming patient messages, and critical handoffs from the surgeon or AI triage."
                        : activeStaff.role === "Nurse"
                          ? "This nurse portal highlights patient updates, adherence, and early warning symptoms so the nurse can follow up quickly."
                          : "This coordinator portal shows all active cases and team notes for operational follow-up."}
                  </p>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/60 py-6">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div>RecoverCare v1.0 - AI triage and care coordination platform</div>
          <div>AI does not prescribe medications. For emergencies, call your local emergency services.</div>
        </div>
      </footer>
    </div>
  );
}