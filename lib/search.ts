import type { RawSearchHit, SourceType } from "./types";
import { COMPETITORS, type Competitor } from "./competitors";

const SERPER_ENDPOINT = "https://google.serper.dev/search";

// Restrict search to recent results. Serper passes this through to Google's
// `tbs` time filter. Valid values: qdr:h (hour), qdr:d (day), qdr:w (week),
// qdr:m (month), qdr:y (year). Default: past month — old competitor mentions
// are rarely actionable as sales signals.
const RECENCY_TBS = process.env.SEARCH_RECENCY_TBS ?? "qdr:m";

interface SerperOrganicResult {
  title?: string;
  link?: string;
  snippet?: string;
  date?: string;
  position?: number;
}

interface SerperResponse {
  organic?: SerperOrganicResult[];
  message?: string;
}

const RELATIVE_AGE_RE = /(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago/i;
const AGE_UNIT_DAYS: Record<string, number> = {
  minute: 1 / 1440,
  hour: 1 / 24,
  day: 1,
  week: 7,
  month: 30,
  year: 365,
};

function maxAgeDaysFromTbs(tbs: string): number {
  const m = /qdr:([hdwmy])(\d+)?/i.exec(tbs);
  if (!m) return Infinity;
  const n = m[2] ? Number(m[2]) : 1;
  switch (m[1].toLowerCase()) {
    case "h": return n / 24;
    case "d": return n;
    case "w": return n * 7;
    case "m": return n * 30;
    case "y": return n * 365;
    default: return Infinity;
  }
}

function isWithinWindow(text: string | undefined, maxAgeDays: number): boolean {
  if (!text) return true; // no date info — keep, tbs already filtered upstream
  const m = RELATIVE_AGE_RE.exec(text);
  if (!m) return true;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const ageDays = n * (AGE_UNIT_DAYS[unit] ?? 1);
  return ageDays <= maxAgeDays;
}

function detectSource(url: string): SourceType {
  const u = url.toLowerCase();
  if (u.includes("linkedin.com/posts") || u.includes("linkedin.com/feed/update")) return "linkedin_post";
  if (u.includes("linkedin.com/jobs")) return "linkedin_job";
  if (u.includes("linkedin.com/company")) return "linkedin_company";
  if (u.includes("linkedin.com/pulse")) return "linkedin_post";
  if (u.match(/(greenhouse|lever|workable|ashbyhq|smartrecruiters|workday|jobvite|breezy|recruitee|jobs\.)/)) return "job_board";
  return "company_site";
}

async function serperSearch(query: string, num: number, apiKey: string, tbs: string): Promise<SerperOrganicResult[]> {
  const res = await fetch(SERPER_ENDPOINT, {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query, num, tbs }),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Serper ${res.status}: ${text}`);
  }
  const data: SerperResponse = await res.json();
  return data.organic ?? [];
}

function buildQueries(competitor: Competitor): { query: string; sourceHint: SourceType }[] {
  const queries: { query: string; sourceHint: SourceType }[] = [];
  const primary = competitor.aliases[0];
  const quoted = `"${primary}"`;
  queries.push({ query: `site:linkedin.com/posts ${quoted}`, sourceHint: "linkedin_post" });
  queries.push({ query: `site:linkedin.com/pulse ${quoted}`, sourceHint: "linkedin_post" });
  queries.push({ query: `site:linkedin.com/jobs ${quoted}`, sourceHint: "linkedin_job" });
  queries.push({ query: `${quoted} alternative hiring assessment`, sourceHint: "other" });
  return queries;
}

export interface SearchOptions {
  apiKey: string;
  maxPerQuery?: number;
  competitors?: Competitor[];
  onProgress?: (msg: string) => void;
}

export async function searchAllCompetitors(opts: SearchOptions): Promise<RawSearchHit[]> {
  const { apiKey, maxPerQuery = 10, competitors = COMPETITORS, onProgress } = opts;
  const hits: RawSearchHit[] = [];
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const tbs = RECENCY_TBS;
  const maxAgeDays = maxAgeDaysFromTbs(tbs);
  onProgress?.(`Recency filter: ${tbs} (~${Math.round(maxAgeDays)}d)`);

  for (const competitor of competitors) {
    const queries = buildQueries(competitor);
    for (const { query } of queries) {
      onProgress?.(`Searching: ${query}`);
      try {
        const results = await serperSearch(query, maxPerQuery, apiKey, tbs);
        let dropped = 0;
        for (const r of results) {
          if (!r.link || !r.title) continue;
          if (seen.has(r.link)) continue;
          if (!isWithinWindow(r.date ?? r.snippet, maxAgeDays)) {
            dropped++;
            continue;
          }
          seen.add(r.link);
          hits.push({
            title: r.title,
            snippet: r.snippet ?? "",
            url: r.link,
            source: detectSource(r.link),
            competitor: competitor.name,
            query,
            fetchedAt: now,
          });
        }
        if (dropped) onProgress?.(`  dropped ${dropped} stale result(s)`);
      } catch (err) {
        onProgress?.(`  ! ${query} failed: ${(err as Error).message}`);
      }
    }
  }

  return hits;
}
