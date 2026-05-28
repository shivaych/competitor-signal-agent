import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const env = readFileSync(".env.local", "utf8");
const vars = {};
for (const line of env.split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const eq = line.indexOf("=");
  if (eq === -1) continue;
  const key = line.slice(0, eq).trim();
  const value = line.slice(eq + 1).trim();
  if (key && value) vars[key] = value;
}
vars["CRON_SECRET"] = randomBytes(32).toString("hex");

function quoteWindows(arg) {
  return `"${String(arg).replace(/"/g, '\\"')}"`;
}

function run(args) {
  return new Promise((resolve, reject) => {
    const cmd = ["vercel", ...args.map(quoteWindows)].join(" ");
    const p = spawn(cmd, { stdio: ["ignore", "pipe", "pipe"], shell: true });
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d.toString()));
    p.stderr.on("data", (d) => (stderr += d.toString()));
    p.on("exit", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`exit ${code}: ${stderr || stdout}`));
    });
  });
}

async function withRetry(fn, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr;
}

for (const [key, value] of Object.entries(vars)) {
  process.stdout.write(`${key} (len=${value.length})... `);
  try {
    await withRetry(() => run(["env", "rm", key, "production", "-y"])).catch(() => {});
    await withRetry(() => run(["env", "add", key, "production", "--value", value, "--force"]));
    console.log("ok");
  } catch (err) {
    console.log("FAILED");
    console.error(err.message);
    process.exit(1);
  }
}
console.log("\nAll env vars set. CRON_SECRET:", vars.CRON_SECRET);
