"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { geoNaturalEarth1, geoPath, geoCentroid, geoInterpolate, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, Geometry } from "geojson";
import world from "world-atlas/countries-110m.json";

const Globe3D = dynamic(() => import("./Globe3D"), { ssr: false, loading: () => <div className="map-loading">Loading globe</div> });

// Map dataset ISO3 codes to the names used in world-atlas.
const TOPO_NAME: Record<string, string> = {
  GBR: "United Kingdom", IRL: "Ireland", FRA: "France", DEU: "Germany", NLD: "Netherlands", AUT: "Austria", CHE: "Switzerland",
  SWE: "Sweden", NOR: "Norway", DNK: "Denmark", FIN: "Finland", ESP: "Spain", ITA: "Italy", TUR: "Turkey",
  USA: "United States of America", CAN: "Canada", BRA: "Brazil", MEX: "Mexico", AUS: "Australia", NZL: "New Zealand",
  JPN: "Japan", KOR: "South Korea", CHN: "China", ZAF: "South Africa", NGA: "Nigeria", KEN: "Kenya", ETH: "Ethiopia",
  UGA: "Uganda", MWI: "Malawi", RWA: "Rwanda", IND: "India", EGY: "Egypt"
};

export type MapRegion = {
  id: number; iso3: string; country: string;
  pulse: number; shock: number; recovery: number; efficiency: number;
  base: [number, number, number]; damage: [number, number, number]; twinIso3: string | null;
};
type Layer = "crash" | "pulse" | "recovery" | "efficiency";
const LAYERS: { key: Layer; label: string }[] = [
  { key: "crash", label: "Crash test" }, { key: "pulse", label: "PULSE score" },
  { key: "recovery", label: "Recovery" }, { key: "efficiency", label: "Efficiency" }
];

// Marsouine palette: go / risky / no-go / undiscovered
export const GO = "#16794a", RISKY = "#d08a12", NOGO = "#c4302b", NODATA = "#d9dee7";

function crashOf(r: MapRegion, sev: number, th: [number, number, number]) {
  const icu = Math.min(r.base[0] + Math.max(r.damage[0], 0) * sev, 100);
  const er = r.base[1] - Math.max(r.damage[1], 0) * sev;
  const wait = r.base[2] + Math.max(r.damage[2], 0) * sev;
  return (icu > th[0] ? 1 : 0) + (er < th[1] ? 1 : 0) + (wait > th[2] ? 1 : 0);
}

export type CountryView = { iso3: string; name: string; color: string; label: string; firstId: number; pass: number; risk: number; fail: number; n: number };

export default function WorldMap({ regions, thresholds }: { regions: MapRegion[]; thresholds: [number, number, number] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [layer, setLayer] = useState<Layer>("crash");
  const [severity, setSeverity] = useState(1);
  const [simulated, setSimulated] = useState(false);
  const [showArcs, setShowArcs] = useState(true);
  const [hover, setHover] = useState<CountryView | null>(null);

  const features = useMemo(() => {
    const topo = world as unknown as { objects: { countries: never } };
    const fc = feature(topo as never, topo.objects.countries) as unknown as { features: Feature<Geometry, { name: string }>[] };
    return fc.features.filter((f) => f.properties.name !== "Antarctica");
  }, []);
  const byName = useMemo(() => new Map(features.map((f) => [f.properties.name, f])), [features]);

  const countries = useMemo(() => {
    const groups = new Map<string, MapRegion[]>();
    regions.forEach((r) => groups.set(r.iso3, [...(groups.get(r.iso3) ?? []), r]));
    const out = new Map<string, CountryView>();
    for (const [iso3, rs] of groups) {
      // Before simulating, the map shows today's level (severity 0); after, the replayed shock.
      const breaks = rs.map((r) => crashOf(r, simulated ? severity : 0, thresholds));
      const pass = breaks.filter((b) => b === 0).length, fail = breaks.filter((b) => b >= 2).length, risk = rs.length - pass - fail;
      let color: string, label: string;
      if (layer === "crash") {
        color = fail / rs.length >= 0.5 ? NOGO : pass / rs.length >= 0.5 ? GO : RISKY;
        label = `${pass} pass · ${risk} at risk · ${fail} fail`;
      } else {
        const key = layer === "pulse" ? "pulse" : layer;
        const avg = rs.reduce((s, r) => s + r[key], 0) / rs.length;
        color = avg >= 65 ? GO : avg >= 35 ? RISKY : NOGO;
        label = `${LAYERS.find((l) => l.key === layer)!.label} ${avg.toFixed(0)}/100`;
      }
      out.set(iso3, { iso3, name: rs[0].country, color, label, firstId: rs[0].id, pass, risk, fail, n: rs.length });
    }
    return out;
  }, [regions, layer, severity, simulated, thresholds]);

  // Country-level twin arcs: most common twin country among each country's regions.
  const arcs = useMemo(() => {
    const out: { from: string; to: string; n: number }[] = [];
    const groups = new Map<string, Map<string, number>>();
    regions.forEach((r) => {
      if (!r.twinIso3) return;
      const m = groups.get(r.iso3) ?? new Map<string, number>();
      m.set(r.twinIso3, (m.get(r.twinIso3) ?? 0) + 1); groups.set(r.iso3, m);
    });
    for (const [from, m] of groups) {
      const [to, n] = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
      out.push({ from, to, n });
    }
    return out;
  }, [regions]);

  const centroid = (iso3: string) => { const f = byName.get(TOPO_NAME[iso3]); return f ? geoCentroid(f) : null; };

  const W = 960, H = 470;
  const projection = useMemo(() => geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features } as never), [features]);
  const path = geoPath(projection);
  const nameToIso = useMemo(() => Object.fromEntries(Object.entries(TOPO_NAME).map(([k, v]) => [v, k])), []);

  const totals = [...countries.values()].reduce((a, c) => ({ pass: a.pass + c.pass, risk: a.risk + c.risk, fail: a.fail + c.fail }), { pass: 0, risk: 0, fail: 0 });
  const open = (c: CountryView) => router.push(`/region/${c.firstId}` as Route);

  return (
    <div className="card map-card">
      <div className="map-bar">
        <div className="seg" role="tablist" aria-label="Map layer">
          {LAYERS.map((l) => (
            <button key={l.key} role="tab" aria-selected={layer === l.key} className={layer === l.key ? "on" : ""} onClick={() => setLayer(l.key)}>{l.label}</button>
          ))}
        </div>
        <div className="seg" aria-label="View">
          <button className={mode === "2d" ? "on" : ""} onClick={() => setMode("2d")}>2D</button>
          <button className={mode === "3d" ? "on" : ""} onClick={() => setMode("3d")}>3D</button>
        </div>
        <label className="small map-toggle"><input type="checkbox" checked={showArcs} onChange={(e) => setShowArcs(e.target.checked)} /> Twin links</label>
      </div>

      <div className="map-stage">
        {mode === "2d" ? (
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="World map of health system resilience">
            <path d={path(geoGraticule10()) ?? ""} fill="none" stroke="#e3e9ee" strokeWidth={0.6} />
            {features.map((f) => {
              const iso = nameToIso[f.properties.name];
              const c = iso ? countries.get(iso) : undefined;
              return (
                <path key={f.properties.name} d={path(f) ?? ""} fill={c ? c.color : NODATA} stroke="#ffffff" strokeWidth={0.6}
                  className={c ? "country live" : "country"} style={c ? { transitionDelay: `${(Math.abs(geoCentroid(f)[0] + 180) / 360) * 600}ms` } : undefined}
                  onMouseEnter={() => c && setHover(c)} onMouseLeave={() => setHover(null)} onClick={() => c && open(c)} />
              );
            })}
            {showArcs && arcs.map((a) => {
              const p = centroid(a.from), q = centroid(a.to);
              if (!p || !q) return null;
              const interp = geoInterpolate(p, q);
              const pts = Array.from({ length: 24 }, (_, i) => projection(interp(i / 23)));
              const [x1, y1] = pts[0]!, [x2, y2] = pts[23]!;
              const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.25;
              return (
                <g key={a.from} className="arc">
                  <path d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`} fill="none" stroke="#0e7c7b" strokeWidth={1.2 + a.n * 0.3} strokeOpacity={0.7} />
                  <circle cx={x2} cy={y2} r={3} fill="#0e7c7b" />
                </g>
              );
            })}
          </svg>
        ) : (
          <Globe3D features={features} countries={countries} nameToIso={nameToIso} arcs={showArcs ? arcs.map((a) => ({ ...a, p: centroid(a.from), q: centroid(a.to) })) : []}
            onHover={setHover} onOpen={open} />
        )}
        {hover && (
          <div className="map-tip">
            <b>{hover.name}</b>
            <span className="small">{hover.label}</span>
            <span className="small muted">Click to open its regions</span>
          </div>
        )}
      </div>

      <div className="map-foot">
        <div className="slider">
          <button className="btn primary" onClick={() => setSimulated(!simulated)}>{simulated ? "Back to today" : "Simulate pandemic"}</button>
          <span className="small" style={{ fontWeight: 500 }}>Severity</span>
          <input type="range" min={0.5} max={1.5} step={0.25} value={severity} onChange={(e) => { setSeverity(Number(e.target.value)); setSimulated(true); }} />
          <span className="num small" style={{ minWidth: 48 }}>{severity.toFixed(2)}×</span>
        </div>
        <div className="legend small">
          <span className="status" style={{ color: GO }}>{layer === "crash" ? `Holds ${totals.pass}` : "65+"}</span>
          <span className="status" style={{ color: RISKY }}>{layer === "crash" ? `At risk ${totals.risk}` : "35–65"}</span>
          <span className="status" style={{ color: NOGO }}>{layer === "crash" ? `Breaks ${totals.fail}` : "under 35"}</span>
          <span className="status" style={{ color: "#a9b1c0" }}>Not in dataset</span>
        </div>
      </div>
      <p className="small muted" style={{ margin: "8px 0 0" }}>
        {layer === "crash" ? (simulated ? `Each region's own pandemic damage replayed on today's level (latest data 2024) at ${severity.toFixed(2)}× severity` : "Today's level (latest data 2024) against the danger lines, before any new shock") : "Country average of its regions' scores"}
        {showArcs ? " · lines link each country to the foreign system most of its regions should learn from" : ""}
      </p>
    </div>
  );
}
