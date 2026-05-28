import type { Lead } from "./types";

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;

function leadLine(l: Lead): string {
  const who = l.person ? `*${l.person}*` : "_unknown_";
  const where = l.company ? ` at *${l.company}*` : "";
  const role = l.role ? ` (${l.role})` : "";
  return `:fire: *${l.score}/5* — ${who}${where}${role} re: *${l.competitor}*\n>${l.context}\n<${l.url}|Open source> · _intent: ${l.intent}_`;
}

export interface SlackNotifyOptions {
  newLeads: Lead[];
  runStats: { searched: number; qualified: number; added: number; total: number };
}

export async function notifySlack(opts: SlackNotifyOptions): Promise<{ sent: boolean; reason?: string }> {
  if (!WEBHOOK_URL) return { sent: false, reason: "SLACK_WEBHOOK_URL not set" };
  const { newLeads, runStats } = opts;
  if (newLeads.length === 0) {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `mylynk Competitor Signal Agent — scan complete. No new leads (${runStats.searched} searched, ${runStats.qualified} qualified).`,
      }),
    });
    return { sent: true };
  }

  const sorted = [...newLeads].sort((a, b) => b.score - a.score);
  const lines = sorted.map(leadLine);

  const header = `*mylynk Competitor Signal Agent* — *${runStats.added} new lead${runStats.added === 1 ? "" : "s"}* (${runStats.qualified} qualified of ${runStats.searched} searched).\n\n*All ${sorted.length} new lead${sorted.length === 1 ? "" : "s"}:*`;

  // Slack hard-caps message text at 40,000 chars; stay well below for safety.
  const MAX_CHARS = 35000;
  const chunks: string[] = [];
  let current = "";
  for (const line of lines) {
    const candidate = current ? `${current}\n\n${line}` : line;
    if (candidate.length > MAX_CHARS && current) {
      chunks.push(current);
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  for (let i = 0; i < chunks.length; i++) {
    const prefix = i === 0
      ? `${header}\n\n`
      : `*mylynk Competitor Signal Agent* — _continued (${i + 1}/${chunks.length})_\n\n`;
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: prefix + chunks[i], unfurl_links: false }),
    });
    if (!res.ok) return { sent: false, reason: `Slack webhook ${res.status}: ${await res.text()}` };
  }
  return { sent: true };
}
