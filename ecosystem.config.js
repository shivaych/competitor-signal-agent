// PM2 config — Competitor Signal Agent.
// Two processes:
//   1) competitor-signal-web  — always-on Next.js dashboard on :3001, fronted by
//      Nginx at http://<server>/competitor (NEXT_BASE_PATH must also be set at
//      build time; the deploy workflow does this).
//   2) competitor-signal-cron — run-once agent (`npm run agent:run`) daily at
//      03:30 UTC, matching the original Vercel cron /api/cron/daily.
module.exports = {
  apps: [
    {
      name: "competitor-signal-web",
      cwd: __dirname,
      script: "node_modules/.bin/next",
      args: "start -p 3001",
      autorestart: true,
      time: true,
      max_memory_restart: "768M",
      env: {
        NODE_ENV: "production",
        PORT: "3001",
        NEXT_BASE_PATH: "/competitor",
      },
    },
    {
      name: "competitor-signal-cron",
      cwd: __dirname,
      script: "npm",
      args: "run agent:run",
      autorestart: false,
      cron_restart: "30 3 * * *",
      time: true,
      max_memory_restart: "768M",
      env: { NODE_ENV: "production", TZ: "UTC" },
    },
  ],
};
