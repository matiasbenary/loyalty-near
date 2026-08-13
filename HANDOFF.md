# Handoff — Loyalty (NEAR)

Last updated: 2026-08-10

## What it is

Loyalty programs for small shops, on NEAR, with **invisible web3**: neither the shop nor the
customer knows there is a blockchain. The shop fills in a form ("Design your card": name, colour,
icon, how many stamps fill the card) and its own contract gets deployed for it.

## The 3 parties

| Party | Role | Knows it is web3 |
|---|---|---|
| **Platform** (the site) | publishes the global contract, creates each shop's subaccount, signs and pays for every transaction | yes |
| **Shop** | `owner` of its contract; the cashier taps a button and the backend signs on its behalf | no |
| **Customer** | just an `AccountId` identifier; never signs, never pays gas | no |

## Current state

- `contract/` — **done and tested** (`cargo test`: 22/22 unit tests pass). Scaffold from
  `cargo near new`, near-sdk 5.29, edition 2024. Everything in a single `src/lib.rs`.
- **Running against testnet** (2026-08-10). Shop sign-up, earn, claim and the counter verified
  on-chain from the UI, with no `data/db.json`.
  - Platform: `loyalty-1786416293.testnet` (key in `web/.env.local`).
  - Current global contract (2026-08-11, after the simplification down to stamps):
    hex `3568bd93644faceb5753c0fdcc4759d0eac35e43f263ea5a819f23b6cadc663d`,
    base58 `4bVEyrGVubdyiCbTLzpxyociHGL2HpHv82P58647KeQ4`, 191393 bytes, cost 19.14 N.
    The build is **not reproducible** (`cargo near build non-reproducible-wasm`) because there is no
    docker here. `useGlobalContract` from near-api-js expects the hash in **hex**; the RPC
    (`view_global_contract_code`) wants it in **base58**. Both are needed.
    The previous ones: `e09ea41a…` (with card types) and `278db3ed…`. Shops created against those
    stay there, because `use_global_contract` pins the version by hash.
  - Publishing the global costs storage with no refund, and it scales with the wasm's size:
    **exactly 0.0001 N/byte** — 19.586 N for 195841 bytes, 20.052 N for 200511. It is linear, and it
    is 10× the normal storage fee (`storage_amount_per_byte` = 1e-5 N/byte) because a global contract
    can never be deleted, so there is no deposit to give back. The faucet gives 10 N per account, so
    it takes two or three accounts pooled together with
    `delete-account <new> beneficiary <platform>`.
- Network: `NEAR_NETWORK=testnet|mainnet` in `web/.env.local` — it is the only thing that has to
  change. `PRIVY_APP_SECRET` is mandatory: without it, `requireUser` rejects every request with 401.

## The contract

State: `owner: AccountId`, `config: CardConfig`, `balances: IterableMap<AccountId, u32>`.

```rust
struct CardConfig { name, color, icon, goal: u32 }   // one single mechanic: stamps
```

`CardConfig` maps 1:1 to the form. **Simplified (2026-08-11):** `Points` and `Discount` were removed,
along with `reward_discount_percent` and the `redeem` method. The full-card prize is now just another
offer on the board — `init(config, reward, …)` publishes it with cost `goal` — so everything the shop
hands over is claimed through the same path: `buy_offer` → the shop's queue → `fulfil_claim`. The
customer shows nothing: what they picked appears only on the counter's screen.

The list of methods and views lives in `contract/README.md`, which is the one that is kept up to date.

No method is `#[payable]`: the relayer only puts up gas, never a deposit.

## The sign-up deadlock (fixed 2026-08-11)

A shop could get stuck forever: `openStore` creates the subaccount and then deploys + `init`s. If the
`init` reverted, the account was left **created and empty**; `getCounter` read "there is no shop", the
`<Gate>` sent it to `/setup`, and `create` died with `Account … already exists`. Since the account
name is derived from `sha256(privy userId)`, it was always the same one: no way out.

Two causes, both fixed in `web/src/lib/relayer.ts`:

1. The `init` really did revert when the args did not match the published wasm (which happened when
   the card types were removed with the old `GLOBAL_CONTRACT_HASH` still in `.env.local`).
2. And on top of that `signAndSendTransaction` returned before the `init`'s receipt executed, so the
   immediate read afterwards did not see a contract even when everything had gone fine. It now runs
   with `waitUntil: 'EXECUTED_OPTIMISTIC'`.

`openStore` now skips `createSubAccount` if the account already exists: an account with no contract is
a half-built shop and gets finished instead of dying. A shop that is genuinely open never gets there,
`createStore` stops it earlier with "You already have a store".

## Decisions made

- **Global contract published by hash, not by account-id.** By account-id, a redeploy changes the code
  of every shop live and the `#[init]` that already ran does not migrate the state. By hash each shop
  stays pinned and migration is a per-shop decision.
- **Signing, as it ended up (2026-08-11):** the platform stores its key in **every shop subaccount**,
  so when signing, `predecessor` = the shop and it passes `assert_owner`. What does **not** work is
  signing from the platform's account: there `predecessor` = platform and it bounces.
- **The customer does have an on-chain account, and does sign.** An ed25519 key in the phone's
  `localStorage`; their account is the implicit `hex(publicKey)`, and it exists from the moment the
  relay transfers it 0.002 N (that transfer *is* the creation). `join` and `buy_offer` are signed by
  the customer as NEP-366 meta-txs and the relay only pays the gas. No login, no Privy on the customer
  side.
- **Internal `u32` balances, no FT NEP-141.** This contradicts an earlier research decision ("points =
  real FT, one token per shop"). It was simplified because points today are neither transferable nor
  leave the shop. Reconcile before promising portability.

## Costs

`deploy-as-global` is paid once (by the platform). Each shop only pays gas on `use-global-hash`. The
state (balances) does live in the shop's account: ~100 bytes per customer ≈ 0.001 N, so the subaccount
needs ~0.05–0.1 N of initial funding.

## Commands

```bash
cd contract && cargo test
cargo near build reproducible-wasm

# new platform (needs ~15 N: the faucet gives 10, so it takes two accounts)
near account create-account sponsor-by-faucet-service $PLATFORM \
  autogenerate-new-keypair save-to-legacy-keychain network-config testnet create

# publish the global contract (once). The hash is the SHA-256 hex the build prints.
cargo near build non-reproducible-wasm
near contract deploy-as-global use-file target/near/contract.wasm \
  as-global-hash $PLATFORM network-config testnet sign-with-legacy-keychain send

# shop sign-up is done by the relayer (web/src/lib/relayer.ts), not the CLI.
```

## Next steps

The five phases of `PLAN.md` are done: relay with meta-tx, sign-up QR, the shop views, marketplace,
landing and skeletons, plus the register code. What is left:

1. **Test the full loop against testnet** — requires going through the Privy login by hand.
2. **`PRODUCT.md` and `DESIGN.md` are out of date**: they say the counter and the customer screens
   "do not exist yet" and mention an `/api/store` that no longer exists. They deserve a pass.
3. **The repo is not in git.** `git init` was never run.

The real surfaces are in `web/FEATURES.md`, which is the one that is kept up to date.

## Known (deliberate) debt

- No NEP-297 events — add them when there is an indexer or dashboard that consumes them.
- No `operators`/staff: one single `owner` per shop. If the platform wants to sign with **one**
  account for N shops, that is ~5 lines (`operators: Vec<AccountId>` + an `assert_owner` that accepts
  them), but a single key means sequential nonces = a bottleneck.
- No cashback (the form shows it as a fourth type; the 3 that were asked for are implemented).
- No state migration: if `CardConfig` changes, already-deployed shops need an
  `#[init(ignore_state)] migrate()`.
