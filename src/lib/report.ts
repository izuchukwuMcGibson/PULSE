import type { Region } from "./types";

const n = (value: unknown, digits = 1) => typeof value === "number" ? value.toFixed(digits) : "not available";

export function formatUsd(value: unknown): string {
  const v = Number(value);
  if (!Number.isFinite(v)) return "not available";
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

const RANK = { PASS: 0, "AT RISK": 1, FAIL: 2 } as const;

export function buildReport(region: Region) {
  const status = region.crash_result;
  const fixed = region.crash_result_fixed as keyof typeof RANK | null | undefined;
  const hasTwin = Boolean(region.twin_id);
  const twinHelps = hasTwin && fixed != null && RANK[fixed] < RANK[status];

  const twin = hasTwin
    ? `Its closest comparable system in another country, ${region.twin_name} (rated ${region.twin_rating}), has similar spending, size and staffing but coped better. Absorbing a shock the way it did would change the stress test from ${status} to ${fixed}.`
    : "No comparable higher-rated system in another country was found.";

  let recommendation: string;
  if (status === "PASS") recommendation = "Maintain current resilience and use the system as a peer-learning reference for others.";
  else if (twinHelps) recommendation = `Learn from ${region.twin_name}: its system absorbed the pandemic shock better from a similar starting point. Study how it protected emergency care, intensive care and elective activity during the crisis.`;
  else if (status === "AT RISK") recommendation = "Prioritise the metric that crosses the danger line before the next major shock.";
  else recommendation = "Fix the 2024 baseline first, especially the metrics already close to their danger lines, before planning for another shock.";

  const impact: string[] = [];
  const money = Number(region.money_saved_usd_per_year);
  const patients = Number(region.extra_patients_same_beds_pct);
  if (hasTwin && money > 0) impact.push(`Delivering the twin's results at the twin's spending level would free about ${formatUsd(money)} a year (estimate).`);
  if (hasTwin && patients > 0) impact.push(`Matching the twin's average length of stay would treat about ${n(patients)}% more patients with the same beds (estimate).`);

  return {
    title: `${region.system_name}: PULSE board brief`,
    summary: `${region.system_name} (${region.country_name}) is rated ${region.rating} with a PULSE score of ${n(region.pulse_score)}. If the pandemic shock happened again from its latest level (2024 data), the stress test result would be ${status}.`,
    findings: [
      `The 2024 baseline is ICU ${n(region.icu_occupancy_pct_2024)}%, ER four-hour performance ${n(region.ed_4hr_pct_2024)}%, and elective waits ${n(region.elective_wait_weeks_2024)} weeks.`,
      `Shock, recovery and efficiency scores are ${n(region.shock_score)}, ${n(region.recovery_score)} and ${n(region.efficiency_score)} out of 100 (higher is better).`,
      twin,
      ...impact
    ],
    recommendation,
    caveat: "Synthetic data (10Alytics Global Hackathon 2026). Not real-world evidence. This is a scenario stress test, not an epidemic forecast."
  };
}
