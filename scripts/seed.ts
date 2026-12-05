// Reset all demo data (contacts, calls, reports, holds, alerts, transactions). Run with `npm run seed`.
// Needs MONGODB_URI. With the in-memory database, use `npm run demo:reset` against the running server.
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. With the in-memory DB, run `npm run demo:reset` while the server runs.");
  process.exit(1);
}
const { connectDb, closeDb } = await import("../server/src/db");
const { seedDemo } = await import("../server/src/services/seed");
await connectDb(console);
await seedDemo();
await closeDb();
console.log("Seeded demo data.");
