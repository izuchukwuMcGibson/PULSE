import Link from "next/link";
import type { Route } from "next";
import { getRegions } from "@/lib/data";
import { CRASH, RATINGS, crashColor, fmt } from "@/lib/format";
import RegionTable, { type Row } from "@/components/RegionTable";
import WorldMap, { type MapRegion } from "@/components/WorldMap";
import { getThresholds } from "@/lib/data";

export const dynamic = "force-static";

const ORDER = ["PASS", "AT RISK", "FAIL"];

export default function Home() {
  const regions = getRegions();
  const total = regions.length;
  const crashCounts = Object.fromEntries(CRASH.map((c) => [c, regions.filter((r) => r.crash_result === c).length]));
  const ratingCounts = RATINGS.map((r) => ({ r, n: regions.filter((x) => x.rating === r).length }));
  const maxRating = Math.max(...ratingCounts.map((x) => x.n));
  const erBreaks = regions.filter((r) => r.ed_4hr_pct_breaks === true).length;
  const helped = regions.filter((r) => r.twin_id && r.crash_result_fixed &&
    ORDER.indexOf(String(r.crash_result_fixed)) < ORDER.indexOf(r.crash_result)).length;

  const byCountry = new Map<string, { sum: number; n: number; id: number; pass: number }>();
  for (const r of regions) {
    const c = byCountry.get(r.country_name) ?? { sum: 0, n: 0, id: r.system_id, pass: 0 };
    c.sum += r.pulse_score; c.n += 1; if (r.crash_result === "PASS") c.pass += 1;
    byCountry.set(r.country_name, c);
  }
  const countries = [...byCountry.entries()].map(([name, c]) => ({ name, avg: c.sum / c.n, id: c.id, pass: c.pass, n: c.n }))
    .sort((a, b) => b.avg - a.avg);

  const byId = new Map(regions.map((r) => [r.system_id, r]));
  const th = getThresholds();
  const mapRegions: MapRegion[] = regions.map((r) => ({
    id: r.system_id, iso3: r.iso3, country: r.country_name,
    pulse: r.pulse_score, shock: Number(r.shock_score), recovery: Number(r.recovery_score), efficiency: Number(r.efficiency_score),
    base: [Number(r.icu_occupancy_pct_2024), Number(r.ed_4hr_pct_2024), Number(r.elective_wait_weeks_2024)],
    damage: [Number(r.icu_occupancy_pct_damage), Number(r.ed_4hr_pct_damage), Number(r.elective_wait_weeks_damage)],
    twinIso3: r.twin_id ? byId.get(Number(r.twin_id))?.iso3 ?? null : null
  }));

  const rows: Row[] = regions.map((r) => ({
    system_id: r.system_id, system_code: r.system_code, system_name: r.system_name, country_name: r.country_name,
    rating: r.rating, pulse_score: r.pulse_score, crash_result: r.crash_result,
    twin_code: (r.twin_code as string) ?? null, crash_result_fixed: (r.crash_result_fixed as string) ?? null
  }));

  return (
    <main>
      <section className="hero">
        <div>
          <p className="eyebrow">If the pandemic shock happened again today (latest data: 2024)</p>
          <h1>Only {crashCounts.PASS} of {total} health systems would hold up</h1>
          <p className="lead">
            PULSE rates every health-system region from AAA to D on how hard the pandemic hit it, how well it recovered and how
            efficiently it uses its money, staff and beds. Then it replays the shock and finds a comparable system abroad that coped better.
          </p>
        </div>
        <div className="card">
          <div className="stat-label">Crash test results, {total} regions</div>
          <div className="stack" style={{ marginTop: 12 }}>
            {CRASH.map((c) => (
              <div key={c} style={{ width: `${(crashCounts[c] / total) * 100}%`, background: crashColor(c) }}>{crashCounts[c]}</div>
            ))}
          </div>
          <div className="legend small">
            <span className="status" style={{ color: crashColor("PASS") }}>Pass <span className="muted">no danger line crossed</span></span>
            <span className="status" style={{ color: crashColor("AT RISK") }}>At risk <span className="muted">1</span></span>
            <span className="status" style={{ color: crashColor("FAIL") }}>Fail <span className="muted">2–3</span></span>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: 16 }}>
        <WorldMap regions={mapRegions} thresholds={[th.icu_occupancy_pct, th.ed_4hr_pct, th.elective_wait_weeks]} />
      </section>

      <section className="grid stats" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="stat-label">Weakest danger line</div>
          <div className="stat-value">{erBreaks}</div>
          <div className="small muted">regions would fall below 60% of ER patients seen within 4 hours</div>
        </div>
        <div className="card">
          <div className="stat-label">Helped by their twin</div>
          <div className="stat-value">{helped}</div>
          <div className="small muted">regions improve their result when they absorb the shock like a comparable system abroad</div>
        </div>
        <div className="card">
          <div className="stat-label">Rating distribution</div>
          <div className="dist">
            {ratingCounts.map(({ r, n }) => (
              <div className="col" key={r}>
                <span className="small num muted">{n}</span>
                <div className="bar" style={{ height: `${(n / maxRating) * 72}px` }} />
                <span className="small num">{r}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2>Countries by average PULSE score</h2>
        <div className="tiles">
          {countries.map((c) => (
            <Link key={c.name} href={`/region/${c.id}` as Route} className="tile" title={`${c.name}: ${c.pass} of ${c.n} regions pass`}>
              <span>{c.name}</span>
              <span className="meter"><div style={{ width: `${c.avg}%` }} /></span>
              <span className="num">{fmt(c.avg, 0)} · {c.pass}/{c.n}</span>
            </Link>
          ))}
        </div>
        <p className="small muted" style={{ margin: "12px 0 0" }}>Score out of 100 · regions passing the crash test</p>
      </section>

      <section className="card">
        <h2>All regions</h2>
        <RegionTable rows={rows} countries={[...byCountry.keys()].sort()} />
      </section>
    </main>
  );
}
