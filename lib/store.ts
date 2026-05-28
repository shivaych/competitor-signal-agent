import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Lead } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");

const READ_ONLY_FS = !!process.env.VERCEL;

async function ensureDir() {
  if (READ_ONLY_FS) return;
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export function leadId(url: string): string {
  return crypto.createHash("sha1").update(url).digest("hex").slice(0, 12);
}

export async function readLeads(): Promise<Lead[]> {
  if (READ_ONLY_FS) return [];
  await ensureDir();
  try {
    const raw = await fs.readFile(LEADS_FILE, "utf8");
    return JSON.parse(raw) as Lead[];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export async function writeLeads(leads: Lead[]): Promise<void> {
  if (READ_ONLY_FS) return;
  await ensureDir();
  await fs.writeFile(LEADS_FILE, JSON.stringify(leads, null, 2), "utf8");
}

export async function upsertLeads(incoming: Lead[]): Promise<{ added: number; total: number }> {
  const existing = await readLeads();
  const byId = new Map(existing.map((l) => [l.id, l]));
  let added = 0;
  for (const lead of incoming) {
    if (!byId.has(lead.id)) added++;
    byId.set(lead.id, lead);
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  await writeLeads(merged);
  return { added, total: merged.length };
}
