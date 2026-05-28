#!/usr/bin/env tsx
import { runAgent } from "../lib/agent";

async function main() {
  const serpApiKey = process.env.SERPER_API_KEY;
  if (!serpApiKey) {
    console.error("SERPER_API_KEY missing. Add it to .env.local or export it.");
    process.exit(1);
  }
  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY missing. Add it to .env.local.");
    process.exit(1);
  }

  const result = await runAgent({
    serpApiKey,
    maxPerQuery: Number(process.env.MAX_RESULTS_PER_QUERY ?? 10),
    onProgress: (m) => console.log(m),
  });

  console.log("\n=== Run summary ===");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
