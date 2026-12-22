import { describe, expect, it } from "vitest";
import { getPatients } from "./data";
import { classifySignal, isolationForestScore, median, robustStats, robustZScore, scoreDataConfidence } from "./analysis";

describe("personal baseline analysis", () => {
  it("computes the median and MAD from baseline samples", () => {
    expect(median([1, 4, 3, 2, 5])).toBe(3);
    expect(robustStats([68, 68, 70, 70, 72])).toEqual({ median: 70, mad: 2 });
  });

  it("shows the demo heart-rate change against Ahmed's own baseline", () => {
    const patient = getPatients()[0];
    const score = robustZScore(78, robustStats(patient.baselineSamples.map((sample) => sample.heartRate)));
    expect(score).not.toBeNull();
    expect(Number(score!.toFixed(1))).toBe(2.8);
  });

  it("returns no score when the personal reference has no spread", () => {
    expect(robustZScore(75, { median: 70, mad: 0 })).toBeNull();
  });

  it("classifies review and urgent signals, but withholds alerts for low-quality data", () => {
    expect(classifySignal(null, 95)).toBe("insufficient");
    expect(classifySignal(3, 45)).toBe("insufficient");
    expect(classifySignal(2.39, 90)).toBe("stable");
    expect(classifySignal(2.4, 90)).toBe("review");
    expect(classifySignal(4, 90)).toBe("urgent");
  });

  it("labels incomplete night coverage as medium confidence", () => {
    const quality = scoreDataConfidence(getPatients()[0]);
    expect(quality.label).toBe("متوسطة");
    expect(quality.note).toContain("القياسات الليلية");
  });

  it("gives an isolated point a higher deterministic forest score", () => {
    const samples = Array.from({ length: 24 }, (_, i) => [68 + (i % 5), 7 + ((i % 3) - 1) * 0.2]);
    const usual = isolationForestScore(samples, [70, 7], { seed: 77 });
    const unusual = isolationForestScore(samples, [90, 3], { seed: 77 });
    expect(unusual).toBeGreaterThan(usual);
    expect(isolationForestScore(samples, [90, 3], { seed: 77 })).toBe(unusual);
  });
});
