import { NextResponse, type NextRequest } from "next/server";
import { runAgent } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const header = req.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const serpApiKey = process.env.SERPER_API_KEY;
  if (!serpApiKey) return NextResponse.json({ error: "SERPER_API_KEY not set" }, { status: 400 });

  try {
    const result = await runAgent({
      serpApiKey,
      maxPerQuery: Number(process.env.MAX_RESULTS_PER_QUERY ?? 10),
      onProgress: (msg) => console.log("[cron daily]", msg),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron daily] failed:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
