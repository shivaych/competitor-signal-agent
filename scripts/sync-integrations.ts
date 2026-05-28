#!/usr/bin/env tsx
import { readLeads } from "../lib/store";
import { notifySlack } from "../lib/slack";
import { syncToSheets } from "../lib/sheets";

async function main() {
  const leads = await readLeads();
  console.log(`Loaded ${leads.length} leads from data/leads.json`);

  const newLeads = leads;
  const stats = {
    searched: 306,
    qualified: leads.length,
    added: leads.length,
    total: leads.length,
  };

  const [slack, sheets] = await Promise.all([
    notifySlack({ newLeads, runStats: stats }).catch((e: Error) => ({ sent: false, reason: e.message })),
    syncToSheets({ leads }).catch((e: Error) => ({ synced: false, reason: e.message })),
  ]);

  console.log("\n=== Slack ===");
  console.log(JSON.stringify(slack, null, 2));
  console.log("\n=== Sheets ===");
  console.log(JSON.stringify(sheets, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
