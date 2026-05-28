"use client";

import { useEffect, useMemo, useState } from "react";
import type { Lead } from "@/lib/types";

export default function Dashboard() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [log, setLog] = useState<string>("");
  const [competitor, setCompetitor] = useState<string>("all");
  const [minScore, setMinScore] = useState<number>(3);

  useEffect(() => {
    fetch("/api/leads")
      .then((r) => r.json())
      .then((d) => setLeads(d.leads ?? []))
      .finally(() => setLoading(false));
  }, []);

  const competitors = useMemo(() => Array.from(new Set(leads.map((l) => l.competitor))).sort(), [leads]);

  const filtered = useMemo(
    () =>
      leads
        .filter((l) => (competitor === "all" ? true : l.competitor === competitor))
        .filter((l) => l.score >= minScore)
        .sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt)),
    [leads, competitor, minScore]
  );

  async function runScan() {
    setScanning(true);
    setLog("Starting scan...\n");
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setLog((l) => l + `ERROR: ${data.error}\n`);
      } else {
        setLog((l) => l + `Done. Searched ${data.searched}, qualified ${data.qualified}, added ${data.added}, total ${data.total}.\n`);
        const fresh = await fetch("/api/leads").then((r) => r.json());
        setLeads(fresh.leads ?? []);
      }
    } catch (err) {
      setLog((l) => l + `ERROR: ${(err as Error).message}\n`);
    } finally {
      setScanning(false);
    }
  }

  function copyPitch(text: string) {
    navigator.clipboard.writeText(text);
  }

  return (
    <div className="container">
      <header>
        <div>
          <h1><span className="accent">mylynk</span> Competitor Signal Agent</h1>
          <div className="sub">Prospects mentioning competitors. Pre-written displacement pitches.</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/api/leads/export"><button className="ghost">Export CSV</button></a>
          <button onClick={runScan} disabled={scanning}>
            {scanning ? "Scanning..." : "Run new scan"}
          </button>
        </div>
      </header>

      <div className="toolbar">
        <label>
          Competitor:&nbsp;
          <select value={competitor} onChange={(e) => setCompetitor(e.target.value)}>
            <option value="all">All</option>
            {competitors.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Min score:&nbsp;
          <select value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
            <option value={1}>1+</option>
            <option value={2}>2+</option>
            <option value={3}>3+</option>
            <option value={4}>4+</option>
            <option value={5}>5 only</option>
          </select>
        </label>
        <div className="status">{filtered.length} lead{filtered.length === 1 ? "" : "s"}</div>
      </div>

      {log && <div className="log">{log}</div>}

      {loading ? (
        <div className="empty">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          No leads yet. Click <b>Run new scan</b> to start.
          <br /><br />
          Make sure <code>SERPER_API_KEY</code> and <code>OPENAI_API_KEY</code> are set in <code>.env.local</code>.
        </div>
      ) : (
        <div className="leads">
          {filtered.map((lead) => (
            <article key={lead.id} className="lead">
              <div className={`score s${lead.score}`}>{lead.score}</div>
              <div className="lead-body">
                <h3><a href={lead.url} target="_blank" rel="noreferrer">{lead.title}</a></h3>
                <div className="meta">
                  <span className="tag">{lead.competitor}</span>
                  <span className="tag">{lead.source}</span>
                  <span className="tag">{lead.intent}</span>
                  {lead.company && <span>{lead.company}</span>}
                  {lead.person && <span> · {lead.person}</span>}
                  {lead.role && <span> · {lead.role}</span>}
                </div>
                <div className="context">{lead.context}</div>
                <details>
                  <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--muted)" }}>Why this score</summary>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{lead.rationale}</div>
                </details>
                <div className="pitch">{lead.pitch}</div>
                <div className="pitch-actions">
                  <button className="ghost" onClick={() => copyPitch(lead.pitch)}>Copy pitch</button>
                  <a href={lead.url} target="_blank" rel="noreferrer"><button className="ghost">Open source</button></a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
