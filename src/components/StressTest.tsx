"use client";

import { useState } from "react";
import { METRICS, crashBg, crashColor, fmt } from "@/lib/format";

type MetricKey = (typeof METRICS)[number]["key"];
type ApiMetric = { key: MetricKey; label: string; baseline: number; projected: number; threshold: number; breaks: boolean };
type ApiResult = { metrics: ApiMetric[]; breaks: number; result: string; severity: number };

const SCALE: Record<MetricKey, number> = { icu_occupancy_pct: 100, ed_4hr_pct: 100, elective_wait_weeks: 40 };
const RANK: Record<string, number> = { PASS: 0, "AT RISK": 1, FAIL: 2 };

function PulseMark() {
  return (
    <svg width="20" height="12" viewBox="0 0 30 18" aria-hidden="true">
      <polyline points="1,10 8,10 11,3 15,16 19,6 22,10 29,10" fill="none" stroke="#e8604c" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function StressTest(props: {
  systemId: number;
  baseline: Record<MetricKey, number>;
  pre: Record<MetricKey, number>;
  thresholds: Record<MetricKey, number>;
  twin: null | { code: string; name: string; rel: Record<MetricKey, number> };
}) {
  const { systemId, baseline, pre, thresholds, twin } = props;
  const [severity, setSeverity] = useState(1);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [withTwin, setWithTwin] = useState(false);
  const [err, setErr] = useState("");

  async function run(sev = severity) {
    setLoading(true); setErr("");
    try {
      const res = await fetch("/api/stress-test", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system_id: systemId, severity: sev })
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      setResult(await res.json());
    } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setLoading(false); }
  }

  // Same formula as the API, with the twin's relative damage applied to this region's pre-pandemic level.
  const twinProjection = (() => {
    if (!twin) return null;
    let breaks = 0;
    const metrics = METRICS.map((m) => {
      const dmg = Math.max(twin.rel[m.key] * Math.abs(pre[m.key]), 0) * severity;
      let v = m.higherIsWorse ? baseline[m.key] + dmg : baseline[m.key] - dmg;
      if (m.key === "icu_occupancy_pct") v = Math.min(v, 100);
      const b = m.higherIsWorse ? v > thresholds[m.key] : v < thresholds[m.key];
      if (b) breaks++;
      return { key: m.key, projected: v, breaks: b };
    });
    return { metrics, result: breaks === 0 ? "PASS" : breaks === 1 ? "AT RISK" : "FAIL" };
  })();

  const view = withTwin && twinProjection ? twinProjection : result;
  const improved = result && twinProjection && RANK[twinProjection.result] < RANK[result.result];

  return (
    <div className="card screen">
      <p className="eyebrow"><PulseMark />Crash test</p>
      <h2>What if the pandemic hit again today?</h2>
      <p className="small muted" style={{ marginTop: -4 }}>
        Replays this region&apos;s own worst pandemic damage on top of its latest level (2024, the most recent year in the data). Danger lines are levels only the worst 10% of all
        region-quarters ever reached
      </p>

      <div className="slider" style={{ margin: "16px 0 32px" }}>
        <span className="small" style={{ fontWeight: 500 }}>Shock severity</span>
        <input type="range" min={0.5} max={1.5} step={0.25} value={severity}
          onChange={(e) => { const s = Number(e.target.value); setSeverity(s); if (result) run(s); }} />
        <span className="num small" style={{ minWidth: 152 }}>{severity.toFixed(2)}× {severity === 1 ? "(same as COVID)" : severity < 1 ? "(milder)" : "(worse)"}</span>
        <button className="btn primary" onClick={() => { setWithTwin(false); run(); }} disabled={loading}>{loading ? "Simulating…" : result ? "Run again" : "Simulate pandemic"}</button>
      </div>
      {err && <p style={{ color: "#e5484d" }}>{err}</p>}

      {METRICS.map((m) => {
        const base = baseline[m.key];
        const proj = view?.metrics.find((x) => x.key === m.key);
        const v = proj ? proj.projected : base;
        const breaks = proj?.breaks ?? false;
        const frac = (val: number) => Math.max(0, Math.min(1, val / SCALE[m.key]));
        const pct = (val: number) => `${frac(val) * 100}%`;
        return (
          <div className="metric-row" key={m.key}>
            <div>
              <span style={{ fontWeight: 500 }}>{m.label}</span>
              <div className="small muted num">2024: {fmt(base)}{m.unit}</div>
            </div>
            <div className="track" aria-label={`${m.label}: ${fmt(v)}${m.unit}`}>
              <div className="base" style={{ width: pct(base) }} />
              {view && <div className="fill" style={{ transform: `scaleX(${frac(v)})`, background: breaks ? "#e5484d" : "#4cc38a" }} />}
              <div className="danger" style={{ left: pct(thresholds[m.key]) }}><span>{m.higherIsWorse ? "max" : "min"} {thresholds[m.key]}{m.unit}</span></div>
              <span className="val">{fmt(v)}{m.unit}</span>
            </div>
          </div>
        );
      })}

      {view && (
        <div className="result-banner" style={{ background: crashBg(view.result) }} aria-live="polite">
          <b style={{ color: crashColor(view.result) }}>{view.result}</b>
          <span className="small">
            {withTwin ? `With ${twin?.name}'s resilience: ` : ""}
            {view.metrics.filter((x) => x.breaks).length === 0 ? "No danger line crossed" :
              `Crosses ${view.metrics.filter((x) => x.breaks).length} danger line(s): ${view.metrics.filter((x) => x.breaks).map((x) => METRICS.find((m) => m.key === x.key)!.label).join(", ")}`}
          </span>
        </div>
      )}

      {result && twin && (
        <div style={{ marginTop: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn secondary" onClick={() => setWithTwin(!withTwin)}>
            {withTwin ? "Show original result" : `Re-test with ${twin.code}'s resilience`}
          </button>
          <span className="small muted">
            {improved ? `Absorbing the shock like ${twin.name} moves this region from ${result.result} to ${twinProjection!.result}.`
              : `Even with ${twin.name}'s resilience the result stays ${twinProjection!.result}: the 2024 baseline itself needs fixing.`}
          </span>
        </div>
      )}
    </div>
  );
}
