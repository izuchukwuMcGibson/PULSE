import type { CrashResult, Region, Thresholds } from "./types";

const metricConfig = [
  { key: "icu_occupancy_pct", higherIsWorse: true, label: "ICU occupancy" },
  { key: "ed_4hr_pct", higherIsWorse: false, label: "ER patients seen within 4 hours" },
  { key: "elective_wait_weeks", higherIsWorse: true, label: "Elective wait" }
] as const;

export function runStressTest(region: Region, severity: number, thresholds: Thresholds) {
  const metrics = metricConfig.map(({ key, higherIsWorse, label }) => {
    const baseline = Number(region[`${key}_2024`]);
    const damage = Math.max(Number(region[`${key}_damage`]), 0) * severity;
    const projected = higherIsWorse ? baseline + damage : baseline - damage;
    const value = key === "icu_occupancy_pct" ? Math.min(projected, 100) : projected;
    const threshold = thresholds[key];
    const breaks = higherIsWorse ? value > threshold : value < threshold;
    return { key, label, baseline, damage, projected: Number(value.toFixed(1)), threshold, breaks };
  });
  const breaks = metrics.filter((metric) => metric.breaks).length;
  const result: CrashResult = breaks === 0 ? "PASS" : breaks === 1 ? "AT RISK" : "FAIL";
  return { system_id: region.system_id, severity, thresholds, metrics, breaks, result };
}
