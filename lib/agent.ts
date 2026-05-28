import { searchAllCompetitors } from "./search";
import { classifySignals } from "./classifier";
import { generatePitch } from "./pitch";
import { leadId, readLeads, upsertLeads } from "./store";
import { notifySlack } from "./slack";
import { readLeadsFromSheets, syncToSheets } from "./sheets";
import { isSheetsConfigured } from "./sheets-config";
import type { Lead } from "./types";

export interface RunOptions {
  serpApiKey: string;
  maxPerQuery?: number;
  minScore?: number;
  onProgress?: (msg: string) => void;
}

export interface RunResult {
  searched: number;
  classified: number;
  qualified: number;
  pitched: number;
  added: number;
  total: number;
  slack: { sent: boolean; reason?: string };
  sheets: { synced: boolean; reason?: string; count?: number };
}

export async function runAgent(opts: RunOptions): Promise<RunResult> {
  const { serpApiKey, maxPerQuery = 10, minScore = 3, onProgress } = opts;
  const useSheets = isSheetsConfigured();

  onProgress?.("Phase 1/4 — searching for competitor mentions");
  const hits = await searchAllCompetitors({ apiKey: serpApiKey, maxPerQuery, onProgress });
  onProgress?.(`  found ${hits.length} unique hits`);

  onProgress?.("Phase 2/4 — classifying with LLM");
  const classified = await classifySignals(hits, onProgress);
  const qualified = classified.filter((c) => c.score >= minScore && c.intent !== "noise" && c.intent !== "vendor");
  onProgress?.(`  ${qualified.length} qualified (score >= ${minScore})`);

  onProgress?.("Phase 3/4 — generating displacement pitches");
  const leads: Lead[] = [];
  const now = new Date().toISOString();
  const PITCH_CONCURRENCY = Number(process.env.PITCH_CONCURRENCY ?? 8);
  for (let i = 0; i < qualified.length; i += PITCH_CONCURRENCY) {
    const batch = qualified.slice(i, i + PITCH_CONCURRENCY);
    const settled = await Promise.all(
      batch.map(async (signal) => {
        try {
          const pitch = await generatePitch(signal);
          return { ...signal, id: leadId(signal.url), pitch, createdAt: now } as Lead;
        } catch {
          return null;
        }
      })
    );
    for (const l of settled) if (l) leads.push(l);
    onProgress?.(`  pitched ${Math.min(i + PITCH_CONCURRENCY, qualified.length)}/${qualified.length}`);
  }

  const existingLeads = useSheets ? await readLeadsFromSheets() : await readLeads();
  const existingIds = new Set(existingLeads.map((l) => l.id));
  const newLeads = leads.filter((l) => !existingIds.has(l.id));

  let added: number;
  let total: number;
  if (useSheets) {
    added = newLeads.length;
    total = existingLeads.length + newLeads.length;
  } else {
    const result = await upsertLeads(leads);
    added = result.added;
    total = result.total;
  }

  const mergedById = new Map(existingLeads.map((l) => [l.id, l]));
  for (const l of leads) mergedById.set(l.id, l);
  const allLeads = Array.from(mergedById.values()).sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));

  onProgress?.("Phase 4/4 — syncing integrations");
  const slack = await notifySlack({
    newLeads,
    runStats: { searched: hits.length, qualified: qualified.length, added, total },
  }).catch<{ sent: boolean; reason?: string }>((e: Error) => ({ sent: false, reason: e.message }));
  const sheets = await syncToSheets({ leads: allLeads }).catch<{
    synced: boolean;
    reason?: string;
    count?: number;
  }>((e: Error) => ({ synced: false, reason: e.message }));
  onProgress?.(`  slack: ${slack.sent ? "ok" : `skip (${slack.reason})`}`);
  onProgress?.(`  sheets: ${sheets.synced ? `ok (${sheets.count} rows)` : `skip (${sheets.reason})`}`);

  return {
    searched: hits.length,
    classified: classified.length,
    qualified: qualified.length,
    pitched: leads.length,
    added,
    total,
    slack,
    sheets,
  };
}
