# Loyalty card contract

One WASM, deployed once as a **global contract**; every shop reuses it by hash and keeps its own state.

```bash
cargo near build reproducible-wasm

# 1) publish the global contract (once)
near contract deploy-as-global use-file target/near/contract.wasm as-hash \
  network-config testnet sign-as platform.testnet

# 2) each shop: use the code + init with the form
near contract deploy use-global-hash <HASH> \
  with-init-call init json-args '{
    "config":{"name":"Coffee Nino","color":"#12A87A","icon":"☕","goal":10},
    "reward":"Free coffee after 10 stamps"}' \
  network-config testnet sign-as coffee-nino.testnet
```

**One mechanic only: stamps.** `goal` is what fills the card and `earn` adds stamps (default 1).

There is no separate `redeem`: `reward` is published at `init` as the **first offer on the board**,
costing `goal`. Which means the full-card prize is an offer like any other and is claimed the same
way — `buy_offer` + `fulfil_claim`. One single path for everything the shop hands over.

## Enrollment

The shop's QR carries a code; the contract stores **only its sha256**, so reading the state is not
enough to sign up: you have to have seen the QR. `init(..., enroll_hash, welcome?)` — without
`enroll_hash` nobody can `join`. `set_enroll_hash(hash)` rotates the code (invalidating the old QR)
and bumps `enroll_version`, which is what lets the platform re-derive the current QR's code without
storing it anywhere.

`welcome` is what signing up credits: 1 stamp by default. Always below `goal` — signing up cannot be
the prize. If the card gets shorter, it is clamped automatically.

## The register code

The customer scans the counter's screen instead of showing anything. `earn_sale(customer, amount,
nonce)` is **owner-only just like `earn`**: the QR's code is signed and validated by the relay, which
is the only thing holding the secret, so the contract never needs to know about HMACs. What it does
store is `last_sale: u64`, and it requires `nonce > last_sale` — 8 bytes instead of a set that grows
with every sale, and it is what makes a photographed QR worthless: the same code never lands twice.

It is monotonic, meaning **one register at a time**. Two registers sharing a shop would race and the
slower one's QR would die; if a shop ever gets two, that means nonce ranges per register.

## The board

Everything a customer can claim, paid with that shop's stamps — the full-card prize included.
`buy_offer` debits the balance and creates a `Claim`, which is what the customer shows at the
counter; `fulfil_claim` marks it delivered and **fails if it already was** — a second scan of the
same code has to shout. Deleting an offer does not touch claims already bought: each claim keeps the
title and the cost it paid.

## Methods

Customer's, by meta-tx: `join(code)`, `buy_offer(id)`, `move_card(to)`.

Shop's: `earn(customer, amount?)`, `earn_sale(customer, amount, nonce)`, `update_config(config)`,
`add_offer(title, cost, stock?)`, `remove_offer(id)`, `fulfil_claim(id)`, `set_enroll_hash(hash)`,
`set_welcome(n)`.

Views: `get_counter(customer?)` (one call per screen), `get_config`, `get_card(customer)`,
`get_customers(from_index?, limit?)`, `get_offers`, `get_claims(customer?, from_index?, limit?)`,
`get_claim(id)`, `get_owner`.

`cargo test` runs the unit tests.
