export type MetricKey = "heartRate" | "sleepHours" | "temperature" | "systolic";
export type MetricValues = Record<MetricKey, number>;
export type QualityFlag = "valid" | "noisy" | "missing";

export interface Reading {
  id: string;
  at: string;
  values: MetricValues;
  quality: QualityFlag;
  source: "synthetic-demo";
}

export type ContextTag = "رياضة" | "دواء فائت" | "نوم ضعيف" | "توتر" | "أعراض" | "أخرى";
export interface ContextEvent {
  id: string;
  patientId: string;
  at: string;
  tag: ContextTag;
  note?: string;
}

export interface SyntheticPatient {
  id: string;
  name: string;
  initials: string;
  age: number;
  sex: "ذكر" | "أنثى";
  summary: string;
  baseline: MetricValues;
  baselineSamples: MetricValues[];
  readings: Reading[];
  missingNightReadings: number;
  expectedNightReadings: number;
  validReadings: number;
  expectedReadings: number;
  contextEvents: ContextEvent[];
}

export const METRICS: Record<MetricKey, { label: string; unit: string; short: string }> = {
  heartRate: { label: "نبض الراحة", unit: "نبضة/دقيقة", short: "النبض" },
  sleepHours: { label: "مدة النوم", unit: "ساعة", short: "النوم" },
  temperature: { label: "درجة الحرارة", unit: "°م", short: "الحرارة" },
  systolic: { label: "الضغط الانقباضي", unit: "mmHg", short: "الضغط" },
};

const baselineHeart = [68, 68, 68, 68, 68.1, 68.1, 70, 70, 70, 70, 71.9, 71.9, 71.9, 71.9, 72, 72, 72];
const baselineSleep = [7, 7.2, 7.5, 6.8, 7.1, 7.3, 7.2, 6.9, 7.4, 7, 7.2, 6.8, 7.1, 7.3, 7.2, 6.9, 7.3];
const baselineTemp = [36.5, 36.6, 36.7, 36.6, 36.8, 36.5, 36.7, 36.6, 36.7, 36.8, 36.6, 36.5, 36.7, 36.6, 36.8, 36.7, 36.6];
const baselinePressure = [116, 118, 119, 117, 120, 118, 121, 117, 119, 122, 118, 116, 120, 119, 117, 121, 118];

const makeFeatures = (heart: number[], sleep: number[], temp: number[], pressure: number[]) =>
  heart.map((heartRate, i) => ({
    heartRate,
    sleepHours: sleep[i % sleep.length],
    temperature: temp[i % temp.length],
    systolic: pressure[i % pressure.length],
  }));

const baselineAhmed = makeFeatures(baselineHeart, baselineSleep, baselineTemp, baselinePressure);
const baselineSalma = makeFeatures(
  [63, 64, 65, 66, 64, 65, 67, 63, 66, 65, 64, 66, 65, 67, 64, 65, 66],
  [7.4, 7.2, 7.8, 7.6, 7.1, 7.5, 7.9, 7.3, 7.7, 7.6, 7.2, 7.8, 7.4, 7.5, 7.3, 7.6, 7.7],
  [36.5, 36.6, 36.7, 36.5, 36.6, 36.7, 36.8, 36.6, 36.5, 36.7, 36.6, 36.8, 36.5, 36.6, 36.7, 36.6, 36.5],
  [112, 115, 114, 116, 113, 117, 115, 114, 116, 112, 115, 113, 117, 114, 116, 115, 113],
);
const baselineFares = makeFeatures(
  [70, 71, 72, 73, 72, 74, 71, 72, 73, 70, 72, 74, 71, 73, 72, 71, 73],
  [6.6, 6.9, 7.1, 6.8, 7.2, 6.7, 7, 6.9, 7.3, 6.8, 7.1, 6.7, 6.9, 7.2, 6.8, 7, 7.1],
  [36.6, 36.7, 36.8, 36.6, 36.7, 36.8, 36.5, 36.7, 36.6, 36.8, 36.7, 36.6, 36.8, 36.7, 36.6, 36.8, 36.7],
  [125, 128, 126, 130, 127, 124, 129, 126, 128, 125, 127, 131, 126, 129, 125, 128, 127],
);

function atOffset(daysAgo: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function readingsFrom(patientId: string, baseline: MetricValues[], recent: MetricValues[], missingIds: number[] = []): Reading[] {
  const initial = baseline.map((values, i) => ({
    id: `${patientId}-base-${i}`,
    at: atOffset(16 - Math.floor(i / 2), i % 2 === 0 ? 8 : 21),
    values,
    quality: missingIds.includes(i) ? "noisy" as const : "valid" as const,
    source: "synthetic-demo" as const,
  }));
  const tail = recent.map((values, i) => ({
    id: `${patientId}-recent-${i}`,
    at: atOffset(2 - i, [8, 13, 21][i % 3]),
    values,
    quality: "valid" as const,
    source: "synthetic-demo" as const,
  }));
  return [...initial, ...tail].sort((a, b) => a.at.localeCompare(b.at));
}

const patients: SyntheticPatient[] = [
  {
    id: "ahmed-ben-salem",
    name: "أحمد بن سالم",
    initials: "أب",
    age: 52,
    sex: "ذكر",
    summary: "متابعة دورية — بيانات تجريبية",
    baseline: { heartRate: 70, sleepHours: 7.2, temperature: 36.7, systolic: 119 },
    baselineSamples: baselineAhmed,
    readings: readingsFrom("ahmed", baselineAhmed, [
      { heartRate: 72, sleepHours: 6.7, temperature: 36.7, systolic: 120 },
      { heartRate: 74, sleepHours: 6.1, temperature: 36.8, systolic: 121 },
      { heartRate: 78, sleepHours: 5.4, temperature: 36.8, systolic: 122 },
    ], [3, 8]),
    missingNightReadings: 2,
    expectedNightReadings: 7,
    validReadings: 18,
    expectedReadings: 21,
    contextEvents: [
      { id: "ctx-ahmed-sleep", patientId: "ahmed-ben-salem", at: atOffset(1, 22), tag: "نوم ضعيف", note: "استيقاظ متكرر خلال الليل" },
      { id: "ctx-ahmed-walk", patientId: "ahmed-ben-salem", at: atOffset(3, 18), tag: "رياضة", note: "مشي خفيف" },
    ],
  },
  {
    id: "salma-trabelsi",
    name: "سلمى الطرابلسي",
    initials: "س ط",
    age: 43,
    sex: "أنثى",
    summary: "متابعة مستقرة — بيانات تجريبية",
    baseline: { heartRate: 65, sleepHours: 7.5, temperature: 36.6, systolic: 115 },
    baselineSamples: baselineSalma,
    readings: readingsFrom("salma", baselineSalma, [
      { heartRate: 64, sleepHours: 7.4, temperature: 36.6, systolic: 114 },
      { heartRate: 66, sleepHours: 7.6, temperature: 36.7, systolic: 116 },
      { heartRate: 65, sleepHours: 7.5, temperature: 36.6, systolic: 115 },
    ]),
    missingNightReadings: 0,
    expectedNightReadings: 7,
    validReadings: 20,
    expectedReadings: 21,
    contextEvents: [{ id: "ctx-salma-med", patientId: "salma-trabelsi", at: atOffset(5, 9), tag: "دواء فائت", note: "مثال توعوي" }],
  },
  {
    id: "fares-jaziri",
    name: "فارس الجزيري",
    initials: "ف ج",
    age: 61,
    sex: "ذكر",
    summary: "تغيّر طفيف — يحتاج متابعة السياق",
    baseline: { heartRate: 72, sleepHours: 6.9, temperature: 36.7, systolic: 127 },
    baselineSamples: baselineFares,
    readings: readingsFrom("fares", baselineFares, [
      { heartRate: 72, sleepHours: 6.8, temperature: 36.7, systolic: 127 },
      { heartRate: 73, sleepHours: 6.4, temperature: 36.8, systolic: 128 },
      { heartRate: 74, sleepHours: 6.6, temperature: 36.7, systolic: 126 },
    ], [10]),
    missingNightReadings: 1,
    expectedNightReadings: 7,
    validReadings: 19,
    expectedReadings: 21,
    contextEvents: [{ id: "ctx-fares-stress", patientId: "fares-jaziri", at: atOffset(1, 20), tag: "توتر", note: "ملاحظة تجريبية" }],
  },
];

export function getPatients(): SyntheticPatient[] {
  return patients;
}

export function getPatient(patientId: string): SyntheticPatient | undefined {
  return patients.find((patient) => patient.id === patientId);
}

export function latestReading(patient: SyntheticPatient): Reading {
  return patient.readings[patient.readings.length - 1];
}

function dateLocale(): string {
  const selected = typeof window === "undefined" ? "ar" : window.localStorage.getItem("medtwin-language");
  return selected === "fr" ? "fr-FR" : selected === "en" ? "en-US" : "ar-TN";
}

export function displayDate(value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat(dateLocale(), options).format(new Date(value));
}

export function displayTime(value: string): string {
  return new Intl.DateTimeFormat(dateLocale(), { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
