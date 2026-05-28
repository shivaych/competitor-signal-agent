import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import type { ClassifiedSignal, RawSearchHit } from "./types";

const ClassificationSchema = z.object({
  score: z.number().int().min(1).max(5).describe("1=noise, 5=hot lead actively evaluating/using a competitor"),
  intent: z.enum(["buyer", "user", "vendor", "noise"]).describe("buyer=evaluating/switching, user=current customer, vendor=competitor or partner promoting, noise=irrelevant"),
  company: z.string().nullable().describe("Company the person works at, if identifiable"),
  person: z.string().nullable().describe("Author / poster name, if identifiable"),
  role: z.string().nullable().describe("Job title or role, if identifiable"),
  context: z.string().describe("One-sentence factual summary of what the post/page says about the competitor"),
  rationale: z.string().describe("Why this score — what signal you saw"),
});

const MODEL_NAME = process.env.AI_MODEL || "gpt-4o-mini";

const SYSTEM_PROMPT = `You qualify sales signals for mylynk.ai (an AI hiring platform that assesses culture fit, soft skills, and values alignment — beyond CVs).

Given a search result that mentions a competitor (HireVue, Mettl, Pymetrics, Plum, Harver, etc.), classify whether it's a sales signal.

Score guide:
- 5 = active buyer (evaluating, comparing, looking to switch, complaining about competitor)
- 4 = current user of competitor (HR/People leader mentioning using the tool)
- 3 = company hiring with competitor in job description (uses the tool — addressable)
- 2 = generic industry commentary mentioning the competitor
- 1 = noise (vendor self-promotion, competitor employee posting, unrelated)

Important: mylynk targets HR/People/Talent leaders at scaling companies (20-80+ employees). A coding bootcamp graduate posting their HackerRank score is NOT a signal — score 1.

Vendor/competitor content rule: if the URL is on a competitor's OWN domain (e.g. codesignal.com, hackerrank.com, hirevue.com, mettl.com, mercer.com, pymetrics.com, plum.io, harver.com, predictiveindex.com, testgorilla.com, vervoe.com, imocha.io, eskill.com) — that's vendor marketing, not a buyer signal. Set intent="vendor" and score=1.`;

async function classifyOne(hit: RawSearchHit): Promise<ClassifiedSignal | null> {
  try {
    const { object } = await generateObject({
      model: openai(MODEL_NAME),
      schema: ClassificationSchema,
      system: SYSTEM_PROMPT,
      prompt: `Competitor mentioned: ${hit.competitor}
Source: ${hit.source}
URL: ${hit.url}
Title: ${hit.title}
Snippet: ${hit.snippet}

Classify this signal.`,
    });
    return { ...hit, ...object };
  } catch {
    return null;
  }
}

const CONCURRENCY = Number(process.env.CLASSIFIER_CONCURRENCY ?? 8);

export async function classifySignals(hits: RawSearchHit[], onProgress?: (msg: string) => void): Promise<ClassifiedSignal[]> {
  const results: ClassifiedSignal[] = [];
  let done = 0;
  for (let i = 0; i < hits.length; i += CONCURRENCY) {
    const batch = hits.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(batch.map(classifyOne));
    for (const r of settled) if (r) results.push(r);
    done += batch.length;
    onProgress?.(`Classified ${done}/${hits.length}`);
  }
  return results;
}
