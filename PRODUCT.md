# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Owners of small independent shops — a café, a bakery, a barber, a kiosk. They run the
business themselves; the person setting up the loyalty program is the same person behind
the counter. They are not technical and have no interest in becoming technical. They use
the product in two distinct sittings: **setup on a laptop** (back office, once, unhurried)
and **daily use on a phone** (at the counter, between customers, one hand, seconds per
interaction). Both sittings are first-class.

Their customers are a second audience who never see this app: they only carry a card
identifier. Customers never sign anything and never pay.

## Product Purpose

Let a small shop launch a working loyalty program in minutes, with no wallet, no gas, no
crypto vocabulary, and no per-customer cost to the shop. The merchant fills in a card
design (name, color, icon, how many stamps fill it, what a full card buys) and the platform
deploys them their own
on-chain contract behind the scenes. Success is a shop that finishes setup in one sitting
and starts stamping the same day, never having learned it is on a blockchain.

## Positioning

**Invisible web3.** Every party keeps its normal role: the platform pays and signs, the
shop owns its contract, the customer is just an identifier. Neither the shop nor the
customer knows or needs to know that NEAR is underneath. Competing SaaS loyalty tools
charge per customer or per month; competing crypto loyalty tools require the merchant to
hold a wallet. This does neither.

## Operating Context

- **Setup (laptop, once):** log in with email/phone via Privy → name the store → design the
  card → add the items sold and their prices.
- **Counter (phone, daily):** staff stamps a card, and accepts whatever customers have
  claimed off the queue on screen.
- **Customer:** carries a card identifier (QR) derived from a device key held in the
  browser, moved onto a Privy-owned account if they choose to keep it.
- Behind all of it: the platform holds a FunctionCall access key per shop and signs and
  pays for every transaction.

## Capabilities and Constraints

- Stack: Next.js 15 (App Router) + TypeScript, Privy for auth, `@near-js` for chain calls,
  a REST relayer at `/api/store`. Styling: **Tailwind v4** — replacing the Bootstrap
  scaffold, which carries no identity worth preserving.
- **One mechanic: stamps.** One stamp per visit; `goal` stamps fill the card. Points and
  discount cards existed in earlier drafts and were **removed** — do not show them.
- **One way to claim.** Everything a customer can get is an offer on the shop's board,
  priced in stamps, including what a full card buys (the offer costing exactly `goal`,
  seeded at `init`). Claiming anything is the same act: the customer spends stamps on
  their phone and it appears on the shop's screen to be accepted. **The customer shows
  nothing and carries no code** — do not give them one to present. There is no second,
  merchant-driven redeem path either — do not design one.
- Cashback appears in older sketches but is **not implemented**. Do not show it.
- Card config is: name, color, icon, goal. An offer is: title, cost in stamps, stock.
- Balances are internal `u32` counters, not transferable tokens. Do not promise
  portability, transfer, or resale of stamps.
- One `owner` per shop; no staff accounts or roles yet.
- No on-chain events, no analytics, no indexer — there is no history or activity feed to
  display, and none may be faked.
- Interface language: English.

## Brand Commitments

The name "Loyalty" is a placeholder and may be changed. There is no logo beyond a drawn
stamp mark in the nav.

**Standing preference (2026-08-11):** the interface follows the category standard for a
modern loyalty-program product, executed at the craft level of Notion, Framer, and Raycast
— calm light surfaces, generous space, precise typography, restraint over expression. The
merchant's chosen colour is the only saturated field on screen. Out-of-category visual
worlds (the earlier enamel-shopfront identity among them) were considered and declined.

## Evidence on Hand

- Working, tested contract at `contract/` (5/5 unit tests).
- Working merchant flow at `web/src/app/page.tsx` — functionally complete, visually
  unstyled Bootstrap. Its behavior and copy intent are evidence; its look is not.
- `HANDOFF.md` records architecture decisions and known deliberate debt.
- **No** real merchant names, logos, testimonials, customer counts, pricing, screenshots,
  or press. None may be invented as fact. Illustrative shop data used to demonstrate the
  interface must be authored at full fidelity and labeled synthetic.

## Product Principles

1. **The blockchain never surfaces.** No wallet, gas, transaction, hash, or account-id
   vocabulary in merchant-facing copy. `store.accountId` is plumbing, not a headline.
2. **Setup is the product.** The moment worth designing for is a shop owner seeing their
   own card exist. Every step before that is friction to be cut.
3. **Two devices, one product.** Laptop setup and phone counter-use are different scenes,
   not one layout stretched.
4. **Say only what is true.** No history, no analytics, no cashback, no transferable
   stamps — until the contract has them.
5. **A shop's card is theirs, not ours.** The merchant picks the color, icon, and name;
   the interface hosts their identity without competing with it.

## Accessibility & Inclusion

Used one-handed at a counter, often in poor light and in a hurry. Touch targets and
contrast must survive that scene, not just a design review.
