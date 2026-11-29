import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { findRegion, getRegions, getThresholds, getTimeseries } from "@/lib/data";
import type { Region } from "@/lib/types";
import { METRICS, crashColor, fmt, ratingStyle, usd } from "@/lib/format";
import TrendChart from "@/components/TrendChart";
import StressTest from "@/components/StressTest";
import BoardReport from "@/components/BoardReport";

type MetricKey = (typeof METRICS)[number]["key"];

export function generateStaticParams() {
  return getRegions().map((r) => ({ id: String(r.system_id) }));
}

const num = (v: unknown) => Number(v);

function ScoreBar({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span><span style={{ fontWeight: 500 }}>{label}</span> <span className="small muted">{hint}</span></span>
        <span className="num">{fmt(value, 0)}/100</span>
      </div>
      <div className="scorebar"><div style={{ width: `${value}%` }} /></div>
    </div>
  );
}

export default function RegionPage({ params }: { params: { id: string } }) {
  const region = findRegion(Number(params.id));
  if (!region) notFound();
  const twin = region.twin_id ? findRegion(Number(region.twin_id)) : undefined;
  const thresholds = getThresholds();
  const series = getTimeseries().filter((r) => Number(r.system_id) === region.system_id);

  const pick = (fn: (k: MetricKey) => number) =>
    Object.fromEntries(METRICS.map((m) => [m.key, fn(m.key)])) as Record<MetricKey, number>;
  const baseline = pick((k) => num(region[`${k}_2024`]));
  const pre = pick((k) => num(region[`${k}_pre`]));
  const twinRel = twin ? pick((k) => num(twin[`${k}_damage`]) / Math.abs(num(twin[`${k}_pre`]))) : null;

  const compare: [string, (r: Region) => string][] = [
    ["Rating", (r) => r.rating],
    ["Spending per person", (r) => usd(r.spend_per_capita_2024)],
    ["Doctors / nurses per 1,000", (r) => `${fmt(r.doctors_per_1000_2024)} / ${fmt(r.nurses_per_1000_2024)}`],
    ["ER seen within 4h (2024)", (r) => `${fmt(r.ed_4hr_pct_2024)}%`],
    ["Elective wait (2024)", (r) => `${fmt(r.elective_wait_weeks_2024)} wks`],
    ["ER drop during pandemic", (r) => `−${fmt(r.ed_4hr_pct_damage)} pts`],
    ["Average stay", (r) => `${fmt(r.los_2024)} days`],
    ["Crash test", (r) => String(r.crash_result)]
  ];

  return (
    <main>
      <Link href="/" className="back">← All regions</Link>
      <div className="region-head">
        <span className="badge xl" style={ratingStyle(region.rating)}>{region.rating}</span>
        <div>
          <h1>{region.system_name}</h1>
          <div className="muted">
            <span className="num">{region.system_code}</span> · {region.country_name} · {String(region.income_group)} ·{" "}
            population {(num(region.population) / 1e6).toFixed(1)}M · PULSE score <span className="num" style={{ color: "var(--text)" }}>{fmt(region.pulse_score)}</span>
          </div>
        </div>
        <span className="status" style={{ marginLeft: "auto", fontSize: 14, color: crashColor(region.crash_result) }}>
          Crash test {region.crash_result.toLowerCase()}
        </span>
      </div>

      <section className="grid g2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2>How the rating is built</h2>
          <ScoreBar label="Shock" value={num(region.shock_score)} hint="how lightly the pandemic hit (30%)" />
          <ScoreBar label="Recovery" value={num(region.recovery_score)} hint="damage undone by 2024 (30%)" />
          <ScoreBar label="Efficiency" value={num(region.efficiency_score)} hint="results vs. money, staff and beds (40%)" />
          <p className="small muted" style={{ marginBottom: 0 }}>Percentile among all 212 regions, higher is better</p>
        </div>
        <div className="card">
          <h2>Before, worst, now</h2>
          <div className="kv small">
            {METRICS.map((m) => (
              <div key={m.key} style={{ display: "contents" }}>
                <span>{m.label}</span>
                <span className="num">
                  {fmt(region[`${m.key}_pre`])} → <span style={{ color: "#e5484d" }}>{fmt(region[`${m.key}_worst`])}</span> → {fmt(region[`${m.key}_2024`])}{m.unit}
                </span>
              </div>
            ))}
          </div>
          <p className="small muted">Pre-pandemic average → worst phase → 2024 · {fmt(num(region.recovery_ratio) * 100, 0)}% of the damage undone</p>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <h2>2018–2024 by quarter</h2>
        <div className="grid g3">
          {METRICS.map((m) => (
            <TrendChart key={m.key} title={m.label} unit={m.unit.trim() === "%" ? "%" : ""} danger={thresholds[m.key]}
              points={series.map((s) => ({ year_quarter: String(s.year_quarter), pandemic_phase: String(s.pandemic_phase), value: num(s[m.key]) }))} />
          ))}
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Shading: <span style={{ background: "#eef2f6", padding: "0 4px" }}>pre-pandemic</span>{" "}
          <span style={{ background: "#f8e6e4", padding: "0 4px" }}>acute</span>{" "}
          <span style={{ background: "#f7f0e0", padding: "0 4px" }}>recovery</span>{" "}
          <span style={{ background: "#e5f2ea", padding: "0 4px" }}>post-pandemic</span> · dashed line = danger line
        </p>
      </section>

      <section style={{ marginBottom: 18 }}>
        <StressTest systemId={region.system_id} baseline={baseline} pre={pre} thresholds={thresholds}
          twin={twin && twinRel ? { code: twin.system_code, name: twin.system_name, rel: twinRel } : null} />
      </section>

      <section className="card" style={{ marginBottom: 18 }}>
        <p className="eyebrow">Learn from a twin</p>
        {twin ? (
          <>
            <h2>{region.system_code} vs. {twin.system_code}: similar resources, different resilience</h2>
            <p className="small muted" style={{ marginTop: -6 }}>
              The closest region in another country by spending, population, doctors, nurses and beds, rated at least two notches higher.
              About 90% of outcome differences are between countries, so the lesson comes from another system
            </p>
            <table>
              <thead><tr><th></th><th>{region.system_code}</th><th>{twin.system_code} (twin)</th></tr></thead>
              <tbody>
                {compare.map(([label, f]) => (
                  <tr key={label}><td>{label}</td><td className="num">{f(region)}</td><td className="num" style={{ color: "var(--text)", fontWeight: 500 }}>{f(twin)}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="grid g3" style={{ marginTop: 16 }}>
              <div className="impact">
                <div className="stat-label">Re-test with twin&apos;s resilience</div>
                <div className="stat-value" style={{ color: crashColor(String(region.crash_result_fixed)) }}>{String(region.crash_result_fixed)}</div>
                <div className="small muted">was {region.crash_result}</div>
              </div>
              <div className="impact">
                <div className="stat-label">Spending freed per year</div>
                <div className="stat-value">{num(region.money_saved_usd_per_year) > 0 ? usd(region.money_saved_usd_per_year) : "–"}</div>
                <div className="small muted">{num(region.money_saved_usd_per_year) > 0 ? "if it got the twin's results at the twin's cost (estimate)" : "twin does not spend less for better results"}</div>
              </div>
              <div className="impact">
                <div className="stat-label">More patients, same beds</div>
                <div className="stat-value">{num(region.extra_patients_same_beds_pct) > 0 ? `+${fmt(region.extra_patients_same_beds_pct)}%` : "–"}</div>
                <div className="small muted">{num(region.extra_patients_same_beds_pct) > 0 ? "if average stay matched the twin (estimate)" : "twin's stays are not shorter"}</div>
              </div>
            </div>
            <p className="small" style={{ marginBottom: 0 }}>
              <Link href={`/region/${twin.system_id}` as Route}>Open {twin.system_name} →</Link>
            </p>
          </>
        ) : (
          <>
            <h2>No twin needed</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              {["AAA", "AA"].includes(region.rating)
                ? "This region is already among the top-rated systems: it is a reference for others."
                : "No comparable, clearly better-rated region in another country was close enough in spending, size and staffing."}
            </p>
          </>
        )}
      </section>

      <BoardReport systemId={region.system_id} />
    </main>
  );
}
