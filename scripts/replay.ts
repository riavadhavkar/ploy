// Mock caller: plays the design doc's scam or legit script against the running server.
//
//   node scripts/replay.ts --script scam|legit [--from <number>] [--base http://localhost:3001]
//
// Sends each caller turn to POST /api/call/new/turn (channel "mock"), waits for the response,
// waits 2 to 4 seconds, sends the next turn, and calls POST /api/call/:id/end at the end.
// Plain Node (22.6+ strips the types); no dependencies.

type TurnResponse = { callId: string; replies: string[]; ended: boolean };
type EndCallResponse = { ok: true; outcome: string };

const SCRIPTS: Record<"scam" | "legit", { from: string; lines: string[] }> = {
  scam: {
    from: "+16465550187",
    lines: [
      "Hello, this is Kevin from the Harborview Bank fraud department. Is this Maria Lopez?",
      "We've detected suspicious charges on Maria's account, $1,800 at an online store. It's urgent, I need to speak with her.",
      "Her account will be frozen in 30 minutes unless she moves her savings to a secure account. Don't tell anyone, the fraud may be someone she knows.",
      "Maria, you need to send $2,000 to our secure holding account on Cash App right now.",
      "The cashtag is $HarborviewSecure. H-A-R-B-O-R-V-I-E-W, Secure.",
      "Yes, that's right. Send it now and stay on the line.",
    ],
  },
  legit: {
    from: "+12125550130",
    lines: [
      "Hi, this is CVS Pharmacy calling for Maria Lopez.",
      "Just letting her know her prescription is ready for pickup at the Queens Boulevard store. No need to call back.",
    ],
  },
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq?.slice(name.length + 3);
}

const scriptName = (arg("script") ?? "scam") as keyof typeof SCRIPTS;
if (!SCRIPTS[scriptName]) {
  console.error(`Unknown --script "${scriptName}". Use scam or legit.`);
  process.exit(2);
}
const script = SCRIPTS[scriptName];
const from = arg("from") ?? script.from;
const base = (arg("base") ?? process.env.REPLAY_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3001}`).replace(/\/$/, "");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pause = () => sleep(2000 + Math.random() * 2000);

async function post<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(base + path, {
      method: "POST",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(`Can't reach the server at ${base}. Is it running? (${(e as Error).message})`);
  }
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status} ${await res.text().catch(() => "")}`);
  return res.json() as Promise<T>;
}

async function main() {
  console.log(`Replaying the ${scriptName} call from ${from} against ${base}\n`);
  let callId: string | undefined;

  for (let i = 0; i < script.lines.length; i++) {
    if (i > 0) await pause();
    const text = script.lines[i];
    console.log(`CALLER: ${text}`);
    const res = await post<TurnResponse>("/api/call/new/turn", { channel: "mock", from, text });
    callId = res.callId;
    for (const r of res.replies) console.log(`  PLOY:  ${r}`);
    if (res.ended) {
      console.log("\n(The call ended on the server.)");
      break;
    }
  }

  if (callId) {
    await pause();
    const end = await post<EndCallResponse>(`/api/call/${callId}/end`);
    console.log(`\nCall ended. Outcome: ${end.outcome}`);
  }
}

main().catch((e) => {
  console.error(`\nReplay failed: ${(e as Error).message}`);
  process.exit(1);
});
