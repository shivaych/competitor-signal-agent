import type { Lead } from "./types";

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

function loadServiceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY ?? process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  let text = raw.trim();
  if (!text.startsWith("{")) {
    try {
      text = Buffer.from(text, "base64").toString("utf8");
    } catch {
      return null;
    }
  }
  try {
    const parsed = JSON.parse(text) as ServiceAccount;
    if (!parsed.client_email || !parsed.private_key) return null;
    return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

function base64url(input: string | Uint8Array): string {
  const buf = typeof input === "string" ? Buffer.from(input) : Buffer.from(input);
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const { createSign } = await import("node:crypto");
  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };
  const header = { alg: "RS256", typ: "JWT" };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claim))}`;
  const sign = createSign("RSA-SHA256");
  sign.update(unsigned);
  const signature = base64url(sign.sign(sa.private_key));
  const jwt = `${unsigned}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`Google token error ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

const HEADERS = [
  "id",
  "createdAt",
  "score",
  "intent",
  "competitor",
  "company",
  "person",
  "role",
  "source",
  "title",
  "url",
  "context",
  "rationale",
  "pitch",
];

function leadRow(l: Lead): (string | number)[] {
  return [
    l.id,
    l.createdAt,
    l.score,
    l.intent,
    l.competitor,
    l.company ?? "",
    l.person ?? "",
    l.role ?? "",
    l.source,
    l.title,
    l.url,
    l.context,
    l.rationale,
    l.pitch,
  ];
}

async function ensureTab(sheetId: string, token: string, sheetName: string): Promise<void> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!metaRes.ok) throw new Error(`Sheets meta failed ${metaRes.status}: ${await metaRes.text()}`);
  const meta = (await metaRes.json()) as { sheets?: { properties?: { title?: string } }[] };
  const exists = meta.sheets?.some((s) => s.properties?.title === sheetName);
  if (exists) return;

  const addRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: sheetName } } }],
      }),
    }
  );
  if (!addRes.ok) throw new Error(`addSheet failed ${addRes.status}: ${await addRes.text()}`);
}

export async function readLeadsFromSheets(opts?: { sheetId?: string; sheetName?: string }): Promise<Lead[]> {
  const sa = loadServiceAccount();
  if (!sa) return [];
  const sheetId = opts?.sheetId ?? process.env.GOOGLE_SHEET_ID;
  if (!sheetId) return [];
  const sheetName = opts?.sheetName ?? process.env.GOOGLE_SHEET_NAME ?? "Competitor Signal Watcher";

  const token = await getAccessToken(sa);
  try {
    await ensureTab(sheetId, token, sheetName);
  } catch {
    return [];
  }

  const range = `${sheetName}!A2:N`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { values?: string[][] };
  const rows = data.values ?? [];
  return rows
    .filter((r) => r.length >= 14 && r[0])
    .map((r) => ({
      id: r[0],
      createdAt: r[1],
      score: Number(r[2]) || 0,
      intent: (r[3] as Lead["intent"]) || "noise",
      competitor: r[4],
      company: r[5] || null,
      person: r[6] || null,
      role: r[7] || null,
      source: (r[8] as Lead["source"]) || "other",
      title: r[9],
      url: r[10],
      query: "",
      fetchedAt: r[1],
      snippet: "",
      context: r[11] || "",
      rationale: r[12] || "",
      pitch: r[13] || "",
    }));
}

export interface SyncSheetsOptions {
  leads: Lead[];
  sheetId?: string;
  sheetName?: string;
}

export async function syncToSheets(opts: SyncSheetsOptions): Promise<{ synced: boolean; reason?: string; count?: number; tab?: string }> {
  const sa = loadServiceAccount();
  if (!sa) return { synced: false, reason: "GOOGLE_SERVICE_ACCOUNT_KEY not set" };
  const sheetId = opts.sheetId ?? process.env.GOOGLE_SHEET_ID;
  if (!sheetId) return { synced: false, reason: "GOOGLE_SHEET_ID not set" };
  const sheetName = opts.sheetName ?? process.env.GOOGLE_SHEET_NAME ?? "Competitor Signal Watcher";

  const token = await getAccessToken(sa);
  await ensureTab(sheetId, token, sheetName);

  const range = `${sheetName}!A1:N`;

  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}:clear`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } }
  );
  if (!clearRes.ok) {
    return { synced: false, reason: `Sheets clear failed ${clearRes.status}: ${await clearRes.text()}` };
  }

  const values = [HEADERS, ...opts.leads.map(leadRow)];
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    }
  );
  if (!writeRes.ok) {
    return { synced: false, reason: `Sheets write failed ${writeRes.status}: ${await writeRes.text()}` };
  }

  return { synced: true, count: opts.leads.length, tab: sheetName };
}
