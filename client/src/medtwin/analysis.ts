import type { MetricKey, MetricValues, SyntheticPatient } from "./data";

export interface RobustStats {
  median: number;
  mad: number;
}

export interface DataConfidence {
  score: number;
  label: "مرتفعة" | "متوسطة" | "منخفضة";
  note: string;
  coverage: number;
  nightCoverage: number;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function robustStats(values: number[]): RobustStats {
  const center = median(values);
  return { median: center, mad: median(values.map((value) => Math.abs(value - center))) };
}

export function robustZScore(value: number, stats: RobustStats): number | null {
  if (!Number.isFinite(value) || stats.mad <= 0) return null;
  return (0.6745 * (value - stats.median)) / stats.mad;
}

export function metricStats(patient: SyntheticPatient, metric: MetricKey): RobustStats {
  return robustStats(patient.baselineSamples.map((sample) => sample[metric]));
}

export function scoreDataConfidence(patient: SyntheticPatient): DataConfidence {
  const coverage = patient.expectedReadings ? (patient.validReadings / patient.expectedReadings) * 100 : 0;
  const nightCoverage = patient.expectedNightReadings
    ? ((patient.expectedNightReadings - patient.missingNightReadings) / patient.expectedNightReadings) * 100
    : 0;
  const validRatio = patient.readings.length
    ? (patient.readings.filter((reading) => reading.quality === "valid").length / patient.readings.length) * 100
    : 0;
  const score = Math.round(Math.max(0, Math.min(100, coverage * 0.6 + nightCoverage * 0.25 + validRatio * 0.15)));
  const label = score >= 90 ? "مرتفعة" : score >= 70 ? "متوسطة" : "منخفضة";
  const note = patient.missingNightReadings > 0
    ? `نقص ${patient.missingNightReadings} من القياسات الليلية المتوقعة`
    : "تغطية القياسات الليلية مكتملة في هذا السيناريو";
  return { score, label, note, coverage: Math.round(coverage), nightCoverage: Math.round(nightCoverage) };
}

export type SignalClassification = "insufficient" | "stable" | "review" | "urgent";

export function classifySignal(zScore: number | null, confidenceScore: number, minimumConfidence = 60): SignalClassification {
  if (zScore === null || confidenceScore < minimumConfidence) return "insufficient";
  if (Math.abs(zScore) >= 4) return "urgent";
  if (Math.abs(zScore) >= 2.4) return "review";
  return "stable";
}

function harmonic(n: number): number {
  let sum = 0;
  for (let i = 1; i < n; i += 1) sum += 1 / i;
  return sum;
}

function expectedPathLength(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * harmonic(n - 1) - (2 * (n - 1)) / n;
}

type IsolationTree =
  | { kind: "leaf"; size: number }
  | { kind: "split"; feature: number; split: number; left: IsolationTree; right: IsolationTree };

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildTree(rows: number[][], depth: number, limit: number, random: () => number): IsolationTree {
  if (rows.length <= 1 || depth >= limit || rows[0]?.length === 0) return { kind: "leaf", size: rows.length };
  const featureCount = rows[0].length;
  const feature = Math.floor(random() * featureCount);
  const values = rows.map((row) => row[feature]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return { kind: "leaf", size: rows.length };
  const split = min + random() * (max - min);
  const leftRows = rows.filter((row) => row[feature] < split);
  const rightRows = rows.filter((row) => row[feature] >= split);
  if (!leftRows.length || !rightRows.length) return { kind: "leaf", size: rows.length };
  return {
    kind: "split",
    feature,
    split,
    left: buildTree(leftRows, depth + 1, limit, random),
    right: buildTree(rightRows, depth + 1, limit, random),
  };
}

function pathLength(tree: IsolationTree, row: number[], depth = 0): number {
  if (tree.kind === "leaf") return depth + expectedPathLength(tree.size);
  return row[tree.feature] < tree.split
    ? pathLength(tree.left, row, depth + 1)
    : pathLength(tree.right, row, depth + 1);
}

/** Deterministic, small-sample Isolation Forest score (higher means more isolated). */
export function isolationForestScore(
  samples: number[][],
  point: number[],
  options: { trees?: number; sampleSize?: number; seed?: number } = {},
): number {
  if (samples.length < 4 || point.length === 0 || samples.some((row) => row.length !== point.length)) return 0;
  const treeCount = options.trees ?? 48;
  const sampleSize = Math.min(options.sampleSize ?? 12, samples.length);
  const maxDepth = Math.ceil(Math.log2(sampleSize));
  const random = seededRandom(options.seed ?? 2026);
  let totalPath = 0;
  for (let treeIndex = 0; treeIndex < treeCount; treeIndex += 1) {
    const shuffled = [...samples].sort(() => random() - 0.5).slice(0, sampleSize);
    const tree = buildTree(shuffled, 0, maxDepth, random);
    totalPath += pathLength(tree, point);
  }
  const normalization = expectedPathLength(sampleSize);
  if (normalization <= 0) return 0;
  return Math.max(0, Math.min(1, 2 ** (-(totalPath / treeCount) / normalization)));
}

export function featureVector(values: MetricValues): number[] {
  return [values.heartRate, values.sleepHours, values.temperature, values.systolic];
}

export function patientIsolationScore(patient: SyntheticPatient, values: MetricValues): number {
  return isolationForestScore(patient.baselineSamples.map(featureVector), featureVector(values));
}

export function formatSigned(value: number | null, digits = 1): string {
  if (value === null) return "غير متاح";
  const rounded = value.toFixed(digits);
  return value > 0 ? `+${rounded}` : rounded;
}
