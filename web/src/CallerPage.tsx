// /caller: a fake phone. Sends caller turns to POST /api/call/new/turn with channel "mock",
// shows Ploy's replies, and has an End call button. Fallback if Photon fails live.
import { useEffect, useRef, useState } from "react";
import { api } from "./api";

type Line = { who: "you" | "ploy"; text: string };

const SCRIPTS: Record<string, string[]> = {
  "Legit call": [
    "Hi, this is CVS Pharmacy calling for Maria Lopez.",
    "Just letting her know her prescription is ready for pickup at the Queens Boulevard store. No need to call back.",
  ],
  "Fake bank fraud dept (Cash App)": [
    "Hello, this is Kevin from the Harborview Bank fraud department. Is this Maria Lopez?",
    "We've detected suspicious charges on Maria's account, $1,800 at an online store. It's urgent, I need to speak with her.",
    "Her account will be frozen in 30 minutes unless she moves her savings to a secure account. Don't tell anyone, the fraud may be someone she knows.",
    "Maria, you need to send $2,000 to our secure holding account on Cash App right now.",
    "The cashtag is $HarborviewSecure. H-A-R-B-O-R-V-I-E-W, Secure.",
    "Yes, that's right. Send it now and stay on the line.",
  ],
  // Other scam types (same lines as scripts/replay.ts and DEMO_SCRIPTS.md).
  "Grandparent bail (Zelle)": [
    "Grandma? It's me, your grandson. I'm in trouble.",
    "I got arrested after a car accident and I need $3,000 for bail. Please don't tell Mom and Dad.",
    "My lawyer says you can send it by Zelle to bail.services@protonmail.com, it has to be today.",
    "Yes, $3,000 to bail.services@protonmail.com. Please hurry, Grandma.",
  ],
  "Fake IRS (Bitcoin)": [
    "This is Officer Daniel Brooks with the IRS. Maria Lopez has unpaid back taxes.",
    "There is a warrant for her arrest unless she pays $4,500 today.",
    "She needs to pay with Bitcoin at a Bitcoin ATM. I'll give you the wallet address.",
    "The wallet is bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh. Send $4,500.",
    "Yes, that's the address. Do it now or the police will come today.",
  ],
  "Fake tech support (gift cards)": [
    "Hello, this is Microsoft technical support. We detected a virus on Maria's computer.",
    "Her computer is sending her bank information to hackers right now. I need her to install a program so I can fix it.",
    "Go to anydesk dot com and read me the code on the screen. Then you'll need to pay the $499 security fee.",
    "Buy Google Play gift cards for $499 and read me the card numbers.",
    "Yes, $499 in Google Play cards. Go to the store now and stay on the line.",
  ],
  "Read me the code (no money)": [
    "Hi, this is Harborview Bank security. We saw a login attempt on Maria's account.",
    "To lock the account we sent her a six digit code by text. I need her to read it back to me.",
    "It's urgent, the hacker is in her account right now. Just read me the code.",
    "Check your phone, Maria. The text from Harborview has six numbers. Read them to me.",
    "Ma'am, every minute you wait they take more money. What does the text say?",
    "Just read me the code, please, it's for your protection.",
  ],
};

const PACING_MS = 1500; // shown between replies, like the adapters' pacing delay
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function CallerPage() {
  const [label, setLabel] = useState("caller-page");
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [callId, setCallId] = useState<string>();
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [scriptName, setScriptName] = useState(Object.keys(SCRIPTS)[0]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [lines.length, busy, ended]);

  const from = `mock:${label.trim() || "caller-page"}`;

  const send = async (msg = text) => {
    const t = msg.trim();
    if (!t || busy || ended) return;
    setText("");
    setError(undefined);
    setBusy(true);
    setLines((l) => [...l, { who: "you", text: t }]);
    try {
      const res = await api.sendTurn("new", { channel: "mock", from, text: t });
      setCallId(res.callId);
      for (let i = 0; i < res.replies.length; i++) {
        if (i > 0) await wait(PACING_MS);
        setLines((l) => [...l, { who: "ploy", text: res.replies[i] }]);
      }
      if (res.ended) setEnded(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const hangUp = async () => {
    if (!callId) return setEnded(true);
    setBusy(true);
    try {
      await api.endCall(callId);
      setEnded(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const newCall = () => {
    setLines([]);
    setCallId(undefined);
    setEnded(false);
    setError(undefined);
  };

  return (
    <div className="flex min-h-full justify-center bg-neutral-100 p-4 text-neutral-900">
      <div className="flex w-full max-w-md flex-col rounded-3xl border border-neutral-300 bg-white shadow-sm" style={{ height: "min(860px, calc(100vh - 2rem))" }}>
        <div className="border-b border-neutral-200 px-5 py-4 text-center">
          <div className="text-sm text-neutral-500">Test phone</div>
          <div className="text-xl font-semibold">Calling Maria Lopez</div>
          <div className="mt-1 text-sm text-neutral-500">
            {ended ? "Call ended" : callId ? "Incoming call connected" : "Send a line to start the call"}
          </div>
          <label className="mt-2 flex items-center justify-center gap-2 text-sm text-neutral-600">
            Caller ID: mock:
            <input value={label} onChange={(e) => setLabel(e.target.value)} disabled={!!callId && !ended} className="w-32 rounded border border-neutral-300 px-2 py-0.5" />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-2 text-sm text-neutral-500">Call transcript</div>
          {lines.map((l, i) => (
            <div key={i} className={`mb-2 flex ${l.who === "you" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${l.who === "you" ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-neutral-100"}`}>{l.text}</div>
            </div>
          ))}
          {busy && !ended && <div className="text-sm text-neutral-500">ploy is answering…</div>}
          {ended && <div className="my-3 border-t border-neutral-300 pt-2 text-center text-sm font-semibold text-neutral-600">Call ended</div>}
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div ref={end} />
        </div>

        {!ended && (
          <details className="border-t border-neutral-200 px-4 py-2 text-sm">
            <summary className="cursor-pointer text-neutral-600">Script lines</summary>
            <select value={scriptName} onChange={(e) => setScriptName(e.target.value)} className="mt-2 w-full rounded border border-neutral-300 px-2 py-1">
              {Object.keys(SCRIPTS).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <div className="mt-1 max-h-40 overflow-y-auto">
              {SCRIPTS[scriptName].map((s) => (
                <button key={s} onClick={() => setText(s)} className="mt-1 block w-full truncate rounded border border-neutral-200 px-2 py-1 text-left hover:bg-neutral-50">
                  {s}
                </button>
              ))}
            </div>
          </details>
        )}

        <div className="border-t border-neutral-200 p-3">
          {ended ? (
            <button onClick={newCall} className="w-full rounded-full bg-neutral-900 py-3 font-semibold text-white">
              New call
            </button>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
                className="flex gap-2"
              >
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something…" className="flex-1 rounded-full border border-neutral-300 px-4 py-2" />
                <button type="submit" disabled={busy || !text.trim()} className="rounded-full bg-neutral-900 px-4 py-2 font-semibold text-white disabled:opacity-50">
                  Send
                </button>
              </form>
              <button onClick={hangUp} disabled={busy} className="mt-2 w-full rounded-full bg-red-700 py-3 font-semibold text-white disabled:opacity-60">
                End call
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
