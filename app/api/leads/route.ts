import { NextResponse } from "next/server";
import { readLeads } from "@/lib/store";
import { readLeadsFromSheets } from "@/lib/sheets";
import { isSheetsConfigured } from "@/lib/sheets-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const leads = isSheetsConfigured() ? await readLeadsFromSheets() : await readLeads();
  return NextResponse.json({ leads });
}
