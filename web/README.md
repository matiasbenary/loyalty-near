This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

## Routes

Two route groups, and the split is the point: `PrivyProvider` is mounted only by `(store)/layout`,
so the screen a customer opens off a QR never loads an auth SDK it has no use for.

| Route | Who | What |
| --- | --- | --- |
| `/` | anyone | The pitch. Sends a logged-in merchant to `/dashboard`. |
| `/setup` | merchant | Name the shop, build the card. One transaction, so a half-built shop cannot exist. |
| `/dashboard` | merchant | The card, the rules, the enrolment QR, what is outstanding, edit and close. |
| `/award` | merchant | The counter: one stamp, by QR or by reading their card. |
| `/claims` | merchant | The one hand-over screen: the queue of what customers have claimed. |
| `/offers` | merchant | The board — everything claimable, the full-card reward included. |
| `/join/<shop>?c=<code>` | customer | What the QR opens. No login, no form, no tap. |
| `/card` | customer | Every card this phone holds, its board, and what is waiting at the counter. |

Anything under `(store)` goes through `<Gate>`, which answers the three cases that are not "here is
your shop" — waiting, not logged in, no shop yet — and sends the last one to `/setup`.

## Environment

`.env.local`:

| Variable | What it is |
| --- | --- |
| `PLATFORM_ACCOUNT_ID` | Publishes the global contract, owns every shop subaccount, pays every fee. |
| `PLATFORM_PRIVATE_KEY` | Its full-access key. Signs the merchant's writes and pays the gas for the customer's. |
| `PLATFORM_ENROLL_SECRET` | HMAC secret the enrolment codes are derived from. **Changing it invalidates every printed QR**, since no code is stored anywhere — see `enrollCode` in `src/lib/relayer.ts`. |
| `GLOBAL_CONTRACT_HASH` | SHA-256 of the published contract wasm; each shop pins this version. |
| `NEAR_NETWORK` | `testnet` (default) or `mainnet`. |
| `NEXT_PUBLIC_NEAR_NETWORK` | The same, for the browser: the customer's device signs its own calls, so it needs an RPC. |
| `NEXT_PUBLIC_PRIVY_APP_ID` / `PRIVY_APP_SECRET` | Merchant login. Customers have none. |

## QR codes

`GET /api/qr` renders PNGs server-side, so no page ever loads a QR library: showing one is an
`<img src>` and saving one is the same href with `download`.

| Request | Encodes | Who |
| --- | --- | --- |
| `/api/qr` | `/join/<shop>?c=<code>` at the shop's current enrolment version | the logged-in merchant only |
| `/api/qr?v=<n>` | the same, pinned to version `n` | the logged-in merchant only |
| `/api/qr?claim=<id>` | `/claims?claim=<id>` | anyone; only the shop can act on it |

The enrolment code is never accepted as a parameter — it is derived from the caller's own Privy
session, so a URL alone can never mint a working QR. Because `enrollCode(shop, version)` is pure,
`?v=<n>` names one fixed code forever, which is what makes caching these immutably honest: an old
printed QR keeps showing the code it was printed with, live or dead.

## Checks

```bash
# The relay's rebuild matches what a device signs. No testnet, no funds, no server.
# Includes a signature recorded off a real browser: the one assert here whose expected bytes
# come from the other side of the wire rather than from this file's own constants.
node --experimental-strip-types scripts/relay-check.mjs

# The stamping screen's one input field reads a customer's card, and nothing else.
node --experimental-strip-types scripts/scan-check.mjs

# A fresh phone enrols against a real shop on testnet. Needs `yarn dev` running.
node --env-file=.env.local --experimental-strip-types scripts/enroll-smoke.mjs s<hex>.<platform>.testnet
```

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More about NEAR

To learn more about NEAR, take a look at the following resources:

- [NEAR Documentation](https://docs.near.org) - learn about NEAR.
- [Frontend Docs](https://docs.near.org/build/web3-apps/quickstart) - learn about this example.

You can check out [the NEAR repository](https://github.com/near) - your feedback and contributions are welcome!

## Learn More about Next.js

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
