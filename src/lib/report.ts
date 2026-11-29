import type { Region } from "./types";

const n = (value: unknown, digits = 1) => typeof value === "number" ? value.toFixed(digits) : "not available";

export function buildReport(region: Region) {
  const status = region.crash_result;
  const twin = region.twin_name ? `Its closest higher-rated cross-country twin is ${region.twin_name} (${region.twin_rating}), with a similarity distance of ${n(region.twin_distance, 3)}.` : "No credible higher-rated cross-country twin was identified.";
  const recommendation = status === "PASS" ? "Maintain current resilience and use the system as a peer-learning reference." : status === "AT RISK" ? "Prioritise the metric(s) that cross the danger line before the next major shock." : "Fix the 2024 baseline first, especially the metrics already beyond their danger lines, before planning for another shock.";
  return {
    title: `${region.system_name} — PULSE board brief`,
    summary: `${region.system_name} (${region.country_name}) is rated ${region.rating} with a PULSE score of ${n(region.pulse_score)}. Its replayed pandemic stress test is ${status}.`,
    findings: [
      `The 2024 baseline is ICU ${n(region.icu_occupancy_pct_2024)}%, ER four-hour performance ${n(region.ed_4hr_pct_2024)}%, and elective waits ${n(region.elective_wait_weeks_2024)} weeks.`,
      `Shock, recovery, and efficiency scores are ${n(region.shock_score)}, ${n(region.recovery_score)}, and ${n(region.efficiency_score)} respectively.`,
      twin,
      region.money_saved_usd_per_year != null ? `The twin comparison estimates $${Number(region.money_saved_usd_per_year).toLocaleString()} saved per year and ${n(region.extra_patients_same_beds_pct)}% more patients with the same beds.` : "No twin-based impact estimate is available."
    ],
    recommendation,
    caveat: "Synthetic data (10Alytics Global Hackathon 2026). Not real-world evidence. This is a scenario stress test, not an epidemic forecast."
  };
}
