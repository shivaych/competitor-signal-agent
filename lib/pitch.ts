import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import type { ClassifiedSignal } from "./types";
import { MYLYNK_POSITIONING } from "./mylynk";

const MODEL_NAME = process.env.AI_MODEL || "gpt-4o-mini";

const SYSTEM_PROMPT = `You write short, personalized sales outreach for mylynk.ai sellers.

mylynk.ai in one line: ${MYLYNK_POSITIONING.oneLiner}

Key differentiators vs competitors:
${MYLYNK_POSITIONING.differentiators.map((d) => `- ${d}`).join("\n")}

Rules:
- 80 words max. LinkedIn DM style — no subject line.
- Open by referencing the specific signal you saw (their post / their job listing / their company page).
- Tie it to ONE mylynk differentiator that's relevant — don't list features.
- End with a soft ask (15-min chat, share a 2-min loom, etc.). No hard sell.
- No emojis. No "Hope this finds you well." No "I noticed you're using X." Be concrete.
- If person/company is unknown, address it to "Hi there" but still reference the post content.`;

export async function generatePitch(signal: ClassifiedSignal): Promise<string> {
  const { text } = await generateText({
    model: openai(MODEL_NAME),
    system: SYSTEM_PROMPT,
    prompt: `Signal:
Competitor mentioned: ${signal.competitor}
Person: ${signal.person ?? "unknown"}
Role: ${signal.role ?? "unknown"}
Company: ${signal.company ?? "unknown"}
Context: ${signal.context}
URL: ${signal.url}

Write the outreach message now.`,
  });
  return text.trim();
}
