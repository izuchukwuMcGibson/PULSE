export const RATINGS = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC", "D"] as const;
export const CRASH = ["PASS", "AT RISK", "FAIL"] as const;

// Rating marks: one green-to-red scale, shown as tinted text marks (not solid blocks).
const RATING_COLORS: Record<string, string> = {
  AAA: "#2e9d63", AA: "#3f9e6a", A: "#6f9b34", BBB: "#a8921c", BB: "#c27d12", B: "#cf6a2c", CCC: "#d9443f", D: "#c03636"
};
export const ratingColor = (r: string) => RATING_COLORS[r] ?? "#7a8296";
export const ratingStyle = (r: string) => ({ color: ratingColor(r), background: `color-mix(in srgb, ${ratingColor(r)} 16%, var(--card))` });

export const crashColor = (c: string) => (c === "PASS" ? "var(--pass)" : c === "AT RISK" ? "var(--risk)" : "var(--fail)");
export const crashBg = (c: string) => `color-mix(in srgb, ${crashColor(c)} 14%, var(--card))`;

export const fmt = (v: unknown, d = 1) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(d) : "–");

export function usd(v: unknown): string {
  const x = Number(v);
  if (!Number.isFinite(x)) return "–";
  if (Math.abs(x) >= 1e9) return `$${(x / 1e9).toFixed(1)}B`;
  if (Math.abs(x) >= 1e6) return `$${(x / 1e6).toFixed(1)}M`;
  if (Math.abs(x) >= 1e3) return `$${(x / 1e3).toFixed(1)}K`;
  return `$${x.toFixed(0)}`;
}

export const METRICS = [
  { key: "icu_occupancy_pct", label: "ICU occupancy", unit: "%", higherIsWorse: true },
  { key: "ed_4hr_pct", label: "ER seen within 4h", unit: "%", higherIsWorse: false },
  { key: "elective_wait_weeks", label: "Elective wait", unit: " wks", higherIsWorse: true }
] as const;

// Phase shading, kept pale so the line stays the subject.
export const PHASE_COLORS: Record<string, string> = {
  "Pre-Pandemic": "#eef2f6",
  "Acute Pandemic": "#f8e6e4",
  Recovery: "#f7f0e0",
  "Post-Pandemic": "#e5f2ea"
};
