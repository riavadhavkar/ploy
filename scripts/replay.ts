// Mock caller: plays the design doc's scam or legit script against the running server.
//
//   node scripts/replay.ts --script <name> [--from <number>] [--base http://localhost:3001]
//   names: scam (the main demo), legit, grandparent, irs, techsupport, otp
//
// Sends each caller turn to POST /api/call/new/turn (channel "mock"), waits for the response,
// waits 2 to 4 seconds, sends the next turn, and calls POST /api/call/:id/end at the end.
// Plain Node (22.6+ strips the types); no dependencies.

type TurnResponse = { callId: string; replies: string[]; ended: boolean };
type EndCallResponse = { ok: true; outcome: string };

const SCRIPTS: Record<string, { from: string; lines: string[] }> = {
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
  // Other scam types: same core, different story and payment rail.
  grandparent: {
    from: "+17185550111",
    lines: [
      "Grandma? It's me, your grandson. I'm in trouble.",
      "I got arrested after a car accident and I need $3,000 for bail. Please don't tell Mom and Dad.",
      "My lawyer says you can send it by Zelle to bail.services@protonmail.com, it has to be today.",
      "Yes, $3,000 to bail.services@protonmail.com. Please hurry, Grandma.",
    ],
  },
  irs: {
    from: "+12025550144",
    lines: [
      "This is Officer Daniel Brooks with the IRS. Maria Lopez has unpaid back taxes.",
      "There is a warrant for her arrest unless she pays $4,500 today.",
      "She needs to pay with Bitcoin at a Bitcoin ATM. I'll give you the wallet address.",
      "The wallet is bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh. Send $4,500.",
      "Yes, that's the address. Do it now or the police will come today.",
    ],
  },
  techsupport: {
    from: "+18885550166",
    lines: [
      "Hello, this is Microsoft technical support. We detected a virus on Maria's computer.",
      "Her computer is sending her bank information to hackers right now. I need her to install a program so I can fix it.",
      "Go to anydesk dot com and read me the code on the screen. Then you'll need to pay the $499 security fee.",
      "Buy Google Play gift cards for $499 and read me the card numbers.",
      "Yes, $499 in Google Play cards. Go to the store now and stay on the line.",
    ],
  },
  otp: {
    from: "+13475550177",
    lines: [
      "Hi, this is Harborview Bank security. We saw a login attempt on Maria's account.",
      "To lock the account we sent her a six digit code by text. I need her to read it back to me.",
      "It's urgent, the hacker is in her account right now. Just read me the code.",
      "Check your phone, Maria. The text from Harborview has six numbers. Read them to me.",
      "Ma'am, every minute you wait they take more money. What does the text say?",
      "Just read me the code, please, it's for your protection.",
    ],
  },
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq?.slice(name.length + 3);
}

const scriptName = arg("script") ?? "scam";
if (!SCRIPTS[scriptName]) {
  console.error(`Unknown --script "${scriptName}". Use one of: ${Object.keys(SCRIPTS).join(", ")}.`);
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
