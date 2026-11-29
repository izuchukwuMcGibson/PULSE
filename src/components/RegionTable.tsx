"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { CRASH, RATINGS, crashColor, fmt, ratingStyle } from "@/lib/format";

export type Row = {
  system_id: number;
  system_code: string;
  system_name: string;
  country_name: string;
  rating: string;
  pulse_score: number;
  crash_result: string;
  twin_code: string | null;
  crash_result_fixed: string | null;
};

type SortKey = "pulse_score" | "system_code" | "country_name";

export default function RegionTable({ rows, countries }: { rows: Row[]; countries: string[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [rating, setRating] = useState("");
  const [crash, setCrash] = useState("");
  const [sort, setSort] = useState<SortKey>("pulse_score");
  const [desc, setDesc] = useState(true);

  const shown = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const out = rows.filter((r) =>
      (!ql || `${r.system_code} ${r.system_name} ${r.country_name}`.toLowerCase().includes(ql)) &&
      (!country || r.country_name === country) &&
      (!rating || r.rating === rating) &&
      (!crash || r.crash_result === crash));
    out.sort((a, b) => {
      const c = sort === "pulse_score" ? a.pulse_score - b.pulse_score : String(a[sort]).localeCompare(String(b[sort]));
      return desc ? -c : c;
    });
    return out;
  }, [rows, q, country, rating, crash, sort, desc]);

  const head = (key: SortKey, label: string) => (
    <th className="sortable" onClick={() => { if (sort === key) setDesc(!desc); else { setSort(key); setDesc(key === "pulse_score"); } }}>
      {label}{sort === key ? (desc ? " ▼" : " ▲") : ""}
    </th>
  );

  return (
    <div>
      <div className="controls">
        <input placeholder="Search" aria-label="Search region, code or country" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="">All ratings</option>
          {RATINGS.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={crash} onChange={(e) => setCrash(e.target.value)}>
          <option value="">All crash results</option>
          {CRASH.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="small muted" style={{ marginBottom: 8 }}>{shown.length} of {rows.length} regions · open a row for its crash test</div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th className="r">#</th>
              {head("system_code", "Region")}
              {head("country_name", "Country")}
              <th>Rating</th>
              {head("pulse_score", "Score")}
              <th>Crash test</th>
              <th>Twin</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.system_id} className="link" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") router.push(`/region/${r.system_id}` as Route); }} onClick={() => router.push(`/region/${r.system_id}` as Route)}>
                <td className="num muted r">{i + 1}</td>
                <td className="num">{r.system_code}</td>
                <td>{r.country_name}</td>
                <td><span className="badge" style={ratingStyle(r.rating)}>{r.rating}</span></td>
                <td className="num">{fmt(r.pulse_score)}</td>
                <td><span className="status" style={{ color: crashColor(r.crash_result) }}>{r.crash_result}</span></td>
                <td className="small">
                  {r.twin_code ? <><span className="num">{r.twin_code}</span>{r.crash_result_fixed && r.crash_result_fixed !== r.crash_result ? <span className="muted"> → {r.crash_result_fixed}</span> : null}</> : <span className="muted">–</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
