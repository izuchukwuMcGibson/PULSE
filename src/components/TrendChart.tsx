import { PHASE_COLORS } from "@/lib/format";

type Point = { year_quarter: string; pandemic_phase: string; value: number };

/** Small server-rendered SVG line chart with pandemic phases shaded and an optional danger line. */
export default function TrendChart({ title, unit, points, danger }: { title: string; unit: string; points: Point[]; danger?: number }) {
  const W = 340, H = 150, L = 34, R = 8, T = 10, B = 22;
  const vals = points.map((p) => p.value).concat(danger ?? []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(points.length - 1, 1);
  const y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const step = (W - L - R) / Math.max(points.length - 1, 1);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];

  return (
    <div>
      <h3>{title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${title} by quarter, 2018 to 2024`}>
        {points.map((p, i) => (
          <rect key={i} x={x(i) - step / 2} y={T} width={step} height={H - T - B} fill={PHASE_COLORS[p.pandemic_phase] ?? "#161a24"} />
        ))}
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1" />
            <text x={L - 5} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#7a8296" fontFamily="ui-monospace, Menlo, monospace">{t.toFixed(0)}</text>
          </g>
        ))}
        {danger !== undefined && (
          <g>
            <line x1={L} x2={W - R} y1={y(danger)} y2={y(danger)} stroke="#10202b" strokeDasharray="4 3" strokeWidth="1.2" opacity="0.7" />
            <text x={W - R - 2} y={y(danger) - 4} fontSize="10" textAnchor="end" fill="#44525e" fontFamily="ui-monospace, Menlo, monospace">danger {danger}{unit}</text>
          </g>
        )}
        <path d={path} fill="none" stroke="#0e7c7b" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => (p.year_quarter.endsWith("Q1") ? (
          <text key={i} x={x(i)} y={H - 6} fontSize="10" textAnchor="middle" fill="#7a8296" fontFamily="ui-monospace, Menlo, monospace">{p.year_quarter.slice(0, 4)}</text>
        ) : null))}
      </svg>
    </div>
  );
}
