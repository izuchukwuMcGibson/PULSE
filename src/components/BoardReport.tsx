"use client";

import { useState } from "react";

type Report = { title: string; summary: string; findings: string[]; recommendation: string; caveat: string };

export default function BoardReport({ systemId }: { systemId: number }) {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system_id: systemId }) });
      if (res.ok) setReport(await res.json());
    } finally { setLoading(false); }
  }

  return (
    <div className="card">
      <p className="eyebrow">For decision makers</p>
      <h2>One-page board brief</h2>
      <p className="small muted" style={{ marginTop: -6 }}>Built only from this region&apos;s numbers, no invented figures</p>
      {!report && <button className="btn" onClick={load} disabled={loading}>{loading ? "Preparing…" : "Generate board brief"}</button>}
      {report && (
        <div className="report">
          <h3>{report.title}</h3>
          <p>{report.summary}</p>
          <ul>{report.findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
          <p><b>Recommendation:</b> {report.recommendation}</p>
          <div className="caveat">{report.caveat}</div>
          <button className="btn secondary" style={{ marginTop: 16 }} onClick={() => window.print()}>Print / save as PDF</button>
        </div>
      )}
    </div>
  );
}
