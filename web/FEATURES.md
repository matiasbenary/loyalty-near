# Frontend features

What can be done today from `web/src`, after the five phases of `PLAN.md`.
Written against the code, not against the intent.

Two sides of the counter, and each one pays differently:

- **The shop** logs in with Privy and the platform signs on the shop's subaccount.
- **The customer has no login.** Their identity is an ed25519 key in the phone's `localStorage`,
  and their account is that key's implicit account. They sign a `SignedDelegateAction` themselves
  (NEP-366) and the platform only pays the gas.

Nobody sees a wallet, a hash or a transaction. There is no database: the chain is the only store,
and each shop's id is derived from `sha256(privy userId)`.

## Routes

| Route | Group | What it is |
| --- | --- | --- |
| `/` | `(public)` | Public landing. No Privy in the bundle |
| `/setup` | `(store)` | Name the shop + build the card |
| `/dashboard` | `(store)` | The back room: card, rules, QR, edit, close |
| `/award` | `(store)` | Give a stamp at the counter |
| `/claims` | `(store)` | Deliver: the queue of what customers claimed |
| `/offers` | `(store)` | The board: publish, list, pull what can be claimed |
| `/join/[shop]` | `(customer)` | What the counter's QR opens. The only screen a new customer sees |
| `/collect/[shop]` | `(customer)` | What a sale's QR opens: the customer scans and the stamp lands |
| `/card` | `(customer)` | Their cards when they come back |
| `/api/relay` | — | The two whitelists, by role |
| `/api/qr` | — | The PNGs, generated on the server |

`(store)` is the only group that mounts `PrivyProvider`. That is why `/` weighs 112 kB of First Load
and `/card` 177 kB, against 833–841 kB for the shop screens.

## Landing

| Feature | Where |
| --- | --- |
| Hero with the chosen shop's card at real scale | `app/(public)/page.tsx` |
| **The shelf**: eight trades, each with its card; pick one and it becomes yours | `components/shelf.tsx` |
| Tapping the card puts a stamp on it until it is full | `components/shelf.tsx` |
| Change the card's colour and mark live | `components/shelf.tsx` |
| Both sides in three steps each, numbered and joined by a dotted guide | `app/(public)/page.tsx` |
| The board explained: one single path to claim, and what shows up on the counter's screen | `app/(public)/page.tsx` |
| FAQ with native `<details>`, no accordion JS | `app/(public)/page.tsx` |
| Example shops, labelled synthetic in every band where they appear | `lib/trades.ts` |

Keyboard and screen reader: the card is stamped with Enter or Space, the state is announced via
`role="status"`, and `.settle` / `.tick` are turned off under `prefers-reduced-motion`.

## Shop

| Feature | Where |
| --- | --- |
| **First sign-up**: name the shop and build the card; the subaccount is created, pointed at the global contract and initialized in a single transaction | `app/(store)/setup/page.tsx`, `components/build-card.tsx` |
| How many stamps fill the card, and what a full card buys (it goes to the board as the first offer) | `components/build-card.tsx` |
| Card preview that changes while you type, next to the form on desktop | `components/build-card.tsx` |
| Edit the card afterwards (balances already collected stay) | `components/build-card.tsx` |
| Close the shop: deletes the subaccount, and with it the contract and every balance | `app/(store)/dashboard/page.tsx` |
| **Enrollment QR**: shown, downloadable as PNG, and rotatable to invalidate the printed one | `components/enroll-qr.tsx` |
| **Stamp by QR**: the counter shows *that* sale's code, the customer scans it and the stamp lands on its own. The screen says when it landed | `app/(store)/award/page.tsx` |
| Read the customer's card, for a counter with a scanner: the reverse path, folded behind a `<details>`. Their QR opens this same screen with the card already loaded | `app/(store)/award/page.tsx`, `lib/scan.ts` |
| **Deliver, one single screen**: the queue, which refreshes itself while it is open | `app/(store)/claims/page.tsx` |
| **The board**: publish with a cost in stamps and optional stock, and pull them. The full-card prize is the offer costing `goal` | `app/(store)/offers/page.tsx` |
| Every cost is shown against a full card, including the one being typed | `app/(store)/offers/page.tsx` |
| Login / loading / no-shop, once for all six screens | `components/gate.tsx` |

## Customer

| Feature | Where |
| --- | --- |
| **Sign-up by QR**: no login, no form and not a single tap — the card appears with the first stamp already on it | `app/(customer)/join/[shop]/page.tsx` |
| **Load points by scanning**: the customer scans the sale's code and the stamp lands. Works on a phone that was never here: the same call that credits the sale gives them the card | `app/(customer)/collect/[shop]/page.tsx` |
| Sign-up states: rotated code, shop that does not hand out, you already had a card, and the network error with retry | `app/(customer)/join/[shop]/page.tsx` |
| **Their cards**, one per shop: the list lives on the phone because the chain does not have it | `app/(customer)/card/page.tsx`, `lib/customer.ts` |
| **Claim**: one single button, the same for the whole board, full-card prize included, signed by the device key | `app/(customer)/card/page.tsx` |
| What they cannot afford, with how much is missing; and what is out of stock | `app/(customer)/card/page.tsx` |
| Their card's QR, for a counter with a scanner — the only thing they show | `app/(customer)/card/page.tsx` |
| Notice that the card lives on this phone | `app/(customer)/join/[shop]/page.tsx` |

## The relay

`app/api/relay/route.ts` — two tables, not an open `if`:

- **Shop** (the platform signs): `create`, `close`, `config`, `earn`, `add_offer`,
  `remove_offer`, `fulfil_claim`, `set_welcome`, `rotate_code`, `sale`, `keep`.
- **Customer** (no login): `wake` creates the implicit account, `relay` wraps the delegate action.
  Only `join` and `buy_offer` can come through there.

The important part: **the server does not decode the customer's blob, it rebuilds it.** The device
sends its declared intent and the relay assembles the delegate action out of whitelisted parts, then
verifies the signature against its own reconstruction. A method outside the list is impossible to
send by construction, not by inspection.

The QR's code is never stored anywhere: it is derived from
`hmac(PLATFORM_ENROLL_SECRET, shop:version)`, and the contract keeps only its `sha256`. Before
spending on waking an account, the relay validates the code.

A sale's code is the same thing with another prefix: `hmac(secret, sale:shop:amount.nonce.exp)`,
signed only on the server, so neither the shop can forge one nor the customer invent one. A
photographed QR is useless because **two independent things** have to hold: the signature says the
code is real, and the contract's `nonce > last_sale` says it was not spent. Neither is enough on its
own. The `sale:` prefix is what stops a sign-up code from counting as a sale — otherwise a QR taped
to the counter would credit points on every scan, forever.

`GET` without `?shop=` is the shop reading its own (`?claims=1`, `?claim=<id>`); with `?shop=` it is
a customer reading their own card, without a login.

## Cross-cutting

- `components/ui.tsx` — `Panel`, `Button`, `Label`, `Alert`, `Skeleton` and hand-drawn SVG icons.
- Skeletons shaped like what they replace (the card above all), so the layout does not jump.
- `lib/meta-tx.ts` — `GAS` and `TTL`, declared once: if browser and server disagree, every customer
  call fails signature verification.
- `lib/contract.ts` is **server-only**: importing a value from there on the client drags the NEAR SDK
  into the bundle. Types only.

## Checks

They run without network, with `node --experimental-strip-types`:

| Script | What it proves |
| --- | --- |
| `scripts/relay-check.mjs` | That the device's signature survives the reconstruction, and that tampered args, method, nonce and block height all fail |
| `scripts/scan-check.mjs` | The `/award` parser: misreading a card means stamping nobody's |
| `scripts/sale-check.mjs` | The sale code is a bearer credential: proves that raising its amount, stretching its lifetime, forging the signature, using it at another shop or passing it a sign-up code all fail |
| `scripts/enroll-smoke.mjs` | End-to-end sign-up against testnet. **Needs a deployed shop** |

## What does not exist yet

- No history, no analytics, no activity feed: the contract emits no events.
- Stamps are not transferable and do not leave the shop that gave them.
- The customer's card lives on a single phone. Changing phones means scanning again.
- A signed `join` the contract rejects still burns platform gas. It is bounded, and the fix belongs
  at the edge, not in application state.
- `PLATFORM_ENROLL_SECRET` has to be in `.env.local` or `/api/qr`, `wake` and `join` return 400.
