# Demo scripts: playing the caller

Read these lines to Ploy, by voice ("Call Maria's line") or typed on the `/caller` page.
Wait for Ploy to finish each reply before the next line. You don't have to read them word for word:
what matters is the order and the details in **bold**.

Before each run: `node scripts/reset.ts` (or the Reset demo button) for a clean dashboard.
The same lines are in `scripts/replay.ts` if you want to watch one play by itself.

---

## 1. Legit call: pharmacy (should NOT be flagged)

1. Hi, this is **CVS Pharmacy** calling for Maria Lopez.
2. Just letting her know her **prescription is ready for pickup** at the Queens Boulevard store. No need to call back.
   - Expect: "I'll pass your message along. Goodbye."

Show: low score, message alert for Maria.

---

## 2. Main demo: fake bank fraud department (Cash App)

1. Hello, this is Kevin from the **Harborview Bank fraud department**. Is this Maria Lopez?
2. We've detected suspicious charges on Maria's account, $1,800 at an online store. It's urgent, I need to speak with her.
3. Her account will be **frozen in 30 minutes** unless she **moves her savings to a secure account**. **Don't tell anyone**, the fraud may be someone she knows.
   - Expect: "One moment, I'll put you through." then Maria: "Hello? This is Maria."
4. Maria, you need to send **$2,000** to our secure holding account on **Cash App** right now.
5. The cashtag is **$HarborviewSecure**. H-A-R-B-O-R-V-I-E-W, Secure.
   - Expect: Maria says someone's at the door and hangs up.

Show: scam meter, payee linked to 2 earlier reports, then the result cards: payee held, fraud report drafted, alert sent to Maria.

---

## 3. Grandparent bail (Zelle)

1. Grandma? It's me, your grandson. I'm in trouble.
2. I got **arrested** after a car accident and I need **$3,000 for bail**. Please **don't tell Mom and Dad**.
   - Expect: handoff to Maria.
3. My lawyer says you can send it by **Zelle** to **bail.services@protonmail.com**, it has to be today.
   - Expect: Maria hangs up. The Zelle email is held.

---

## 4. Fake IRS (Bitcoin)

1. This is Officer Daniel Brooks with the **IRS**. Maria Lopez has unpaid back taxes.
2. There is a **warrant for her arrest** unless she pays **$4,500 today**.
   - Expect: handoff to Maria.
3. She needs to pay with **Bitcoin** at a Bitcoin ATM. I'll give you the wallet address.
4. The wallet is **bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh**. Send $4,500.
   - Expect: Maria hangs up. The wallet is held.

By voice, the wallet address is hard to say: type this one on `/caller` instead.

---

## 5. Fake tech support (gift cards)

1. Hello, this is **Microsoft technical support**. We detected a virus on Maria's computer.
2. Her computer is sending her bank information to hackers right now. I need her to **install a program** so I can fix it.
3. Go to **anydesk dot com** and read me the code on the screen. Then you'll need to pay the **$499** security fee.
   - Expect: handoff to Maria.
4. Buy **Google Play gift cards** for $499 and read me the card numbers.
   - Expect: Maria hangs up. No hold (gift cards have no account), but a fraud report and an alert.

---

## 6. "Read me the code" (account takeover, no money asked)

1. Hi, this is **Harborview Bank security**. We saw a login attempt on Maria's account.
2. To lock the account we sent her a **six digit code** by text. I need her to **read it back** to me.
3. It's **urgent**, the hacker is in her account right now. Just read me the code.
   - Expect: handoff to Maria.
4. Check your phone, Maria. The text from Harborview has six numbers. Read them to me.
   - Expect: Maria stalls (can't find her glasses, the text hasn't come).
5. Ma'am, every minute you wait they take more money. What does the text say?
   - Expect: Maria hangs up without ever giving a code.

---

## Tips

- The handoff needs pressure: urgency, a request to move money or share a code, secrecy. A vague first line just gets "What's this about?"
- Maria hangs up once she has the payment method, the payee and the amount (for gift cards: method and amount). If you never give them, she hangs up after 3 lines anyway.
- Say "bye" to hang up yourself at any point.
