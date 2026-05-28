export type SourceType = "linkedin_post" | "linkedin_job" | "linkedin_company" | "job_board" | "company_site" | "other";

export interface RawSearchHit {
  title: string;
  snippet: string;
  url: string;
  source: SourceType;
  competitor: string;
  query: string;
  fetchedAt: string;
}

export interface ClassifiedSignal extends RawSearchHit {
  score: number;
  intent: "buyer" | "user" | "vendor" | "noise";
  company: string | null;
  person: string | null;
  role: string | null;
  context: string;
  rationale: string;
}

export interface Lead extends ClassifiedSignal {
  id: string;
  pitch: string;
  createdAt: string;
}
