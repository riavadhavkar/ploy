// Reset the demo through the running server (so in-memory state and the dashboard reset too).
//   node scripts/reset.ts          empty the demo data, then reseed the demo setup (contacts, 2 scam reports, ...)
//   node scripts/reset.ts --wipe   empty everything, no seed data
// Without --wipe, falls back to `npm run seed` if the server is down. Plain Node, no dependencies.
import { execSync } from "node:child_process";

const wipe = process.argv.includes("--wipe");
const base = (process.env.REPLAY_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3001}`).replace(/\/$/, "");
try {
  const res = await fetch(`${base}/api/demo/${wipe ? "wipe" : "reset"}`, { method: "POST" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  console.log(wipe ? "Database emptied via the server." : "Demo reset via the server.");
} catch (err) {
  if (wipe) {
    console.error(`Wipe failed (${(err as Error).message}). Start the server (npm run dev) and try again.`);
    process.exit(1);
  }
  console.warn(`Server reset failed (${(err as Error).message}); seeding the database directly.`);
  execSync("npm run seed", { stdio: "inherit" });
}
