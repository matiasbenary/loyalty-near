# Action plan — from what exists to what is missing

Starting state (2026-08-11): 2 pages (`/` = welcome + sign-up + build card + back room,
`/counter` = the counter), 1 route `/api/shop`, the card contract as a global contract in a
subaccount per shop, the platform signing everything with its own key. No customer side, no QR,
no marketplace, no skeletons.

Decisions that pin down the design:

- **Marketplace per shop.** Offers are paid with that shop's points. It fits the contract that
  already exists: no FT, no central contract, no exchange rate.
- **Customer without login.** Scanning the QR generates a keypair on the device; their identity is
  that key's implicit account (`hex(publicKey)`). Zero friction.
- **Relay = real NEP-366 meta-tx.** The customer signs a `SignedDelegateAction` with their key and
  the relay wraps it and pays the gas. Shop actions are still signed by the platform.

`near-api-js@7.2` already ships everything needed (`buildDelegateAction`, `Signer.signDelegateAction`,
`actions.signedDelegate`, `encodeSignedDelegate`): no dependencies to add for this.

---

## Phase 0 — Contract

It blocks everything else, so it goes first. All in `contract/src/lib.rs`, one test per new method in
the `#[cfg(test)]` that already exists. When done: rebuild and **redeploy the global contract**, and
update `GLOBAL_CONTRACT_HASH` in `.env.local`.

New state:

```rust
enroll_code: String,        // the secret the QR carries; rotatable
welcome: u32,               // points/stamps the sign-up gives (0 = none)
offers: IterableMap<u32, Offer>,
claims: IterableMap<u32, Claim>,
next_id: u32,               // a single one for offers and claims, that's enough
```

Customer methods (they arrive by meta-tx, `predecessor` = the customer's implicit account):

- `join(code: String) -> Card` — validates the code, **rejects if the account is already in
  `balances`** (this is what prevents farming the sign-up), inserts it and credits `welcome`. On
  `Discount` cards they enter with balance 0. Returns the card so it can be painted immediately.
- `buy_offer(id: u32) -> Claim` — debits `offer.cost` from the customer's balance, decrements `stock`
  if it has one, and creates a `Claim { id, customer, title, fulfilled: false }`.

Shop methods (they already arrive signed by the platform):

- `add_offer(title, cost, stock: Option<u32>) -> u32`, `remove_offer(id)`
- `fulfil_claim(id)` — idempotent: if it was already `fulfilled`, panic with a clear message.
- `set_enroll_code(code)` — to invalidate a leaked QR.
- `set_welcome(n)`

Views: `get_offers()`, `get_claims(from, limit)`, `get_claim(id)`, and extend `get_counter` so it also
returns `offers` and the count of pending claims (one call per screen, as it already does today).

`validate()` adds: `cost > 0`, `title` not empty, `welcome <= goal`.

> **Watch the storage.** The subaccount starts with 0.1 N and pays the storage of every customer
> (~100 bytes) and every claim. That is ~100 customers. At the end of phase 1 the relay checks the
> shop's balance before writing and tops it up by 0.1 N if it dropped below 0.05 N.

## Phase 1 — Relay and customer key

`lib/relayer.ts` grows two paths, and `/api/shop` is renamed to `/api/relay` with a whitelist per
role (no open `if action ===`):

```
shop      (the platform signs, on the subaccount)
  init, earn, redeem, update_config, add_offer, remove_offer, fulfil_claim,
  set_enroll_code, set_welcome
customer  (SignedDelegateAction, the platform only pays the gas)
  join, buy_offer
```

New `lib/customer.ts` (browser):

1. `KeyPair` in `localStorage`; if there is none, `KeyPair.fromRandom('ed25519')`.
2. `accountId = Buffer.from(publicKey.data).toString('hex')` — the implicit account.
3. `POST /api/relay {action:'wake', publicKey}` → if the implicit account does not exist, the server
   transfers it 0.002 N: that **is** the account creation, and it leaves the device key as a
   full-access key. Idempotent: if it already exists, it does nothing.
4. `buildDelegateAction` with `nonce = accessKey.nonce + 1n`,
   `maxBlockHeight = current block + 120`, signed with `KeyPairSigner`, and send the
   `encodeSignedDelegate` in base64.

Server, on receiving a signed delegate: **decode before sending** and reject if the `receiverId` does
not match `s[0-9a-f]{16}.<platform>` or if any `functionCall.methodName` is not in the customer
whitelist. This is a trust boundary — the relay spends the platform's money, nothing gets signed
blind.

Check this phase leaves behind: `scripts/enroll-smoke.ts` — generates a key, wakes the account, does a
`join` by meta-tx against a testnet shop and fails if the balance did not end up at `welcome`.

## Phase 2 — Enrollment QR as PNG and the first point

- `yarn add qrcode` (+ `@types/qrcode`). It is the plan's only new dependency.
- `app/api/qr/route.ts`: `QRCode.toBuffer(url)` → `image/png`, `Cache-Control: immutable`.
  The server generates the PNG: on the client there is no canvas, no library, no blob.
  Showing it = `<img src="/api/qr?d=...">`. Downloading = the same href with `download="qr.png"`.
  Nothing client-side.
- The QR points at `/join/<shopAccountId>?c=<enroll_code>`.
- `app/join/[shop]/page.tsx` — the only screen a new customer sees. On open: wakes the key, sends the
  `join`, and shows the card **with its first point already on it**. No login, no form, not a tap.
  States: invalid/rotated code, you already had a card (→ `/card`), shop does not exist.
- `app/card/page.tsx` — the customer's card when they come back: balance, what is missing, the offers
  they can pay for, and their claims with a QR to show at the counter.
  Explicit notice that the card lives on this phone.

## Phase 3 — Split the shop views

Today everything is in two files. It gets split, and `/` is left for the landing (phase 5):

| Route | What it is | Where it comes from |
| --- | --- | --- |
| `/dashboard` | Card, rules, sign-up QR + download, number of customers, points in circulation, pending claims, edit/delete | today's `BackRoom`, extended |
| `/award` | Give stamps or points | `/counter` as it stands |
| `/redeem` | Paste/scan a claim code → validate → hand over (`fulfil_claim`), and the full-card reward (`redeem`) | the redeem block of `/counter` |
| `/claims` | Queue of pending claims, oldest on top, tap to hand over | new |
| `/offers` | The marketplace: create, list, delete offers | phase 4 |

The shop sign-up (`NameShop` + `BuildCard`) moves to `/setup`, and `/dashboard` redirects there if
there is no shop yet. `BuildCard` already works for both create and edit, it is left alone.
`Navigation` gets the shop links, with the active one marked.

Scanning input: the text field that already works stays (a code reader types and sends Enter, so
there is nothing to do). `BarcodeDetector` if the browser has it, and if not, the field — no camera
library gets added.

## Phase 4 — Points marketplace

- `/offers` (shop): form with title + cost in points + optional stock, list of what is published and
  deletion. The cost is always shown against the card's `goal`, so the shop can see whether it is
  asking too much.
- On `/card` (customer): offers sorted by cost, the ones out of reach greyed out with "you need N
  more", and the affordable ones with a button that fires `buy_offer` by meta-tx. On buying, the
  claim appears with its QR — that is what they show at the counter.
- The loop closes in the shop's `/claims` and `/redeem`.

## Phase 5 — Landing and skeletons

- `/` genuinely public, and **worth looking at** — not a hero with three bullets. Hero, how it works
  in 3 steps, the three card types, the marketplace, FAQ, CTA, and at least one piece you can play
  with: the example card actually responding (stamps filling up, colour changing) is the product demo
  and already exists as a component. All with the system already in `globals.css` — no animation
  dependencies, no new libraries.
- `<Skeleton>` in `components/ui.tsx` (a div with `animate-pulse`, no dependency) and
  `<CardSkeleton>` shaped exactly like the card so the layout does not jump. It replaces the
  `Waiting()` with "One moment…" on all 7 screens.
  Next's `loading.tsx` is no use: all these pages are `'use client'` and fetch their data in a
  `useEffect`.

## Phase 6 — Documentation

Rewrite `web/FEATURES.md`, which today describes a product that does not exist (FT per shop, drops,
coupons, scratch cards, an `/api/relay` with meta-tx that was not meta-tx, and 9 nonexistent
components).

---

## Order and dependencies

```
Phase 0 (contract) ──┬─→ Phase 1 (relay + key) ──→ Phase 2 (QR + first point) ─┐
                     └─→ Phase 3 (shop views) ────────────────────────────────┬─┴→ Phase 4 (marketplace)
                                                                             └──→ Phase 5 (landing + skeletons)
```

Phases 3 and 5 do not depend on 1: if work has to be parallelized, that is where it goes.
Phase 2 is the one that has to be tested on testnet with a real phone before moving on.

## What this plan deliberately does not do

- **No FT NEP-141.** With a marketplace per shop, the contract's `u32` balances are enough. It is
  only needed if one day the points have to leave the shop.
- **The customer's card lives on a single phone.** That is the consequence of having no login. If it
  starts to hurt, the fix is an endpoint that migrates a balance from one implicit account to another
  after email verification — not a redesign.
- **No drops, coupons, expiry or scratch cards.** They were in the old FEATURES.md, not in the ask.
- **No database.** The chain stays the only store, and every account id is derived: there is nothing
  to look up anywhere.
