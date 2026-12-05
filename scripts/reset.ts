// Reset the demo through the running server (so in-memory state and the dashboard reset too).
// Falls back to `npm run seed` if the server is down. Plain Node, no dependencies.
import { execSync } from "node:child_process";

const base = (process.env.REPLAY_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3001}`).replace(/\/$/, "");
try {
  const res = await fetch(`${base}/api/demo/reset`, { method: "POST" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  console.log("Demo reset via the server.");
} catch (err) {
  console.warn(`Server reset failed (${(err as Error).message}); seeding the database directly.`);
  execSync("npm run seed", { stdio: "inherit" });
}
