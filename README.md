# mylynk Competitor Signal Agent

Finds LinkedIn posts, job descriptions, and company pages that mention mylynk.ai's competitors (HireVue, Mettl, Pymetrics, Plum, Harver, Predictive Index, TestGorilla, Vervoe, etc.), classifies each one as a sales signal with an LLM, and drafts a personalized displacement pitch.

Built on Next.js 16 + Vercel AI SDK v6 + OpenAI + Serper.dev.

## How it works

```
Serper search ─► LLM classifier (1-5 score) ─► LLM pitch writer ─► Google Sheets + Slack
   (LinkedIn posts/jobs/companies + job boards + general web)
```

Leads are stored in Google Sheets (the durable store) and the latest run's high-score leads are posted to Slack as a digest. The local CLI and `npm run dev` also write to `data/leads.json` for offline review.

Per competitor, the agent runs four query variants:
- `site:linkedin.com/posts "<competitor>"`
- `site:linkedin.com/pulse "<competitor>"`
- `site:linkedin.com/jobs "<competitor>"`
- `"<competitor>" (experience OR using OR replaced OR alternative OR vs) hiring`

Each result is scored 1–5 by the classifier (5 = active buyer evaluating a switch). Only score ≥ 3 leads get a generated pitch.

## Setup

```bash
npm install
cp .env.example .env.local
# fill in SERPER_API_KEY (https://serper.dev — 2,500 free searches)
# fill in OPENAI_API_KEY (https://platform.openai.com/api-keys)
# optional: SLACK_WEBHOOK_URL + GOOGLE_SERVICE_ACCOUNT_KEY + GOOGLE_SHEET_ID
```

### Slack integration (optional)

1. Go to https://api.slack.com/messaging/webhooks
2. Create a Slack app → enable Incoming Webhooks → add a webhook to your target channel
3. Paste the URL into `SLACK_WEBHOOK_URL` in `.env.local`

After each scan, the agent posts a digest with the top 10 score-4+ leads.

### Google Sheets integration (optional)

1. Go to https://console.cloud.google.com/iam-admin/serviceaccounts
2. Create a new service account → Add Key → JSON. Download the JSON file.
3. Enable the Google Sheets API for the project: https://console.cloud.google.com/apis/library/sheets.googleapis.com
4. Create a new Google Sheet. Copy the ID from the URL (between `/d/` and `/edit`).
5. Open the sheet → Share → paste the service account's `client_email` → give Editor access.
6. In `.env.local`:
   - `GOOGLE_SERVICE_ACCOUNT_KEY` — paste either the full JSON contents or a base64-encoded version (the loader handles both)
   - `GOOGLE_SHEET_ID` — the ID from step 4
   - `GOOGLE_SHEET_NAME` — tab name (default: `Competitor Signal Watcher`; created automatically if missing)

When Sheets is configured, it becomes the source of truth — the dashboard reads leads back from the sheet so the deployed agent stays stateful across function invocations. The agent overwrites the tab with all current leads on every run.

## Run

**Dashboard (recommended):**
```bash
npm run dev
# open http://localhost:3000 — click "Run new scan"
```

**CLI:**
```bash
npm run agent:run
```

Results land in `data/leads.json` and the dashboard.

## Deploy

```bash
vercel deploy --prod
vercel env add SERPER_API_KEY
vercel env add OPENAI_API_KEY
vercel env add SLACK_WEBHOOK_URL          # optional
vercel env add GOOGLE_SERVICE_ACCOUNT_KEY # optional
vercel env add GOOGLE_SHEET_ID            # optional
vercel env add CRON_SECRET                # required if you want to lock the cron endpoint
```

The `/api/scan` and `/api/cron/daily` routes are configured with `maxDuration = 300` (Vercel Fluid Compute).

A daily cron is already registered in `vercel.json` (`30 3 * * *` → `/api/cron/daily`). It re-runs the full pipeline and re-syncs Sheets + Slack. If `CRON_SECRET` is set, the cron route only accepts requests with `Authorization: Bearer <secret>` — Vercel cron triggers automatically include this header.

## Configuration

- **Competitors** — edit `lib/competitors.ts`. Each entry has aliases used in search queries.
- **mylynk positioning** — edit `lib/mylynk.ts`. The pitch generator reads from this.
- **Search depth** — `MAX_RESULTS_PER_QUERY` env var (default 10).
- **Model** — `AI_MODEL` env var (default `gpt-4o-mini`).

## Cost notes

- **Serper.dev**: 2,500 free searches on signup. One scan runs 48 queries (12 competitors × 4 query types).
- **OpenAI (gpt-4o-mini)**: classifier + pitch per qualified signal. Typical scan: ~300 classify calls + ~60 pitches ≈ $0.05–0.15.

## Limitations

- **LinkedIn ToS**: we don't scrape LinkedIn directly — only what Google has already indexed (`site:linkedin.com/posts`). Coverage is partial. For deeper LinkedIn data, use the official Sales Navigator API or a compliant data provider.
- **Cold start**: the very first scan may return few high-score leads. Tune `lib/competitors.ts` aliases and re-run.
- **No CRM push** — leads land in Google Sheets and the dashboard offers a CSV export (`/api/leads/export`) you can import into HubSpot / Salesforce / Apollo. There's no automatic two-way sync.
