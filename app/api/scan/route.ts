import { NextResponse } from "next/server";
import { runAgent } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST() {
  const serpApiKey = process.env.SERPER_API_KEY;
  if (!serpApiKey) {
    return NextResponse.json({ error: "SERPER_API_KEY not set" }, { status: 400 });
  }
  try {
    const result = await runAgent({
      serpApiKey,
      maxPerQuery: Number(process.env.MAX_RESULTS_PER_QUERY ?? 10),
      onProgress: (msg) => console.log("[agent]", msg),
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
