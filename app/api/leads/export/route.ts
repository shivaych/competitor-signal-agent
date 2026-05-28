import { NextResponse } from "next/server";
import { readLeads } from "@/lib/store";
import { readLeadsFromSheets } from "@/lib/sheets";
import { isSheetsConfigured } from "@/lib/sheets-config";
import type { Lead } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLUMNS: { key: keyof Lead; header: string }[] = [
  { key: "id", header: "id" },
  { key: "createdAt", header: "createdAt" },
  { key: "score", header: "score" },
  { key: "intent", header: "intent" },
  { key: "competitor", header: "competitor" },
  { key: "company", header: "company" },
  { key: "person", header: "person" },
  { key: "role", header: "role" },
  { key: "source", header: "source" },
  { key: "title", header: "title" },
  { key: "url", header: "url" },
  { key: "context", header: "context" },
  { key: "rationale", header: "rationale" },
  { key: "pitch", header: "pitch" },
];

function escapeCsv(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (s.includes(",") || s.includes("\"") || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(leads: Lead[]): string {
  const header = COLUMNS.map((c) => c.header).join(",");
  const rows = leads.map((l) => COLUMNS.map((c) => escapeCsv(l[c.key])).join(","));
  return [header, ...rows].join("\n");
}

export async function GET() {
  const leads = isSheetsConfigured() ? await readLeadsFromSheets() : await readLeads();
  const csv = toCsv(leads);
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mylynk-leads-${stamp}.csv"`,
    },
  });
}
