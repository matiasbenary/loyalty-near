// End to end, against real testnet: a fresh device key scans a shop's QR and walks away with the
// card and its first stamp. Nothing is mocked — the account is created, the meta-transaction is
// signed by the device and paid for by the platform.
//
//   yarn dev                                                     # in another terminal
//   node --env-file=.env.local --experimental-strip-types \
//     scripts/enroll-smoke.mjs s<16 hex>.<platform>.testnet
//
// Needs PLATFORM_ENROLL_SECRET (to derive the QR code) and a shop that already exists. Each run
// costs the platform ~0.002 N and leaves one throwaway customer on the shop's books.
import assert from 'node:assert/strict';
import { Account, JsonRpcProvider, KeyPair, KeyPairSigner, actions, keyToImplicitAddress } from 'near-api-js';

const { enrollCode } = await import('../src/lib/relayer.ts');

const SHOP = process.argv[2];
const BASE = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000';
const RPC = `https://rpc.${process.env.NEAR_NETWORK ?? 'testnet'}.near.org`;
// Same single declaration the browser and the relay read — never restated here.
const { GAS, TTL } = await import('../src/lib/meta-tx.ts');

assert.ok(SHOP, 'pass the shop account id: node scripts/enroll-smoke.mjs s<hex>.<platform>');

async function api(path, body) {
  const res = await fetch(`${BASE}/api/relay${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  assert.ok(res.ok, `${path}: ${data.error ?? res.statusText}`);
  return data;
}

const shopQuery = `?shop=${encodeURIComponent(SHOP)}`;
const before = await api(shopQuery);
assert.ok(before, `${SHOP} has no shop on it`);
console.log(`shop  ${before.config.name}, welcome ${before.welcome}, code version ${before.enroll_version}`);

// What the printed QR carries.
const code = enrollCode(SHOP, before.enroll_version);

// A brand new phone.
const keyPair = KeyPair.fromRandom('ed25519');
const publicKey = keyPair.getPublicKey();
const customer = keyToImplicitAddress(publicKey);
console.log(`phone ${customer}`);

const woken = await api('', { action: 'wake', shop: SHOP, code, publicKey: publicKey.toString() });
assert.equal(woken.accountId, customer, 'the relay woke a different account than the key names');
console.log('woken — the implicit account exists and the device key opens it');

// The customer signs for themselves; the platform only pays. A fresh nonce every time.
const account = new Account(customer, new JsonRpcProvider({ url: RPC }), new KeyPairSigner(keyPair));
const args = JSON.stringify({ code });
async function join() {
  const { signedDelegate } = await account.createSignedMetaTransaction({
    receiverId: SHOP,
    actions: [actions.functionCall('join', new TextEncoder().encode(args), GAS, 0n)],
    blockHeightTtl: TTL,
  });
  const { delegateAction } = signedDelegate;
  return api('', {
    action: 'relay',
    shop: SHOP,
    method: 'join',
    args,
    publicKey: delegateAction.publicKey.toString(),
    nonce: delegateAction.nonce.toString(),
    maxBlockHeight: delegateAction.maxBlockHeight.toString(),
    signature: Buffer.from(signedDelegate.signature.signature.data).toString('base64'),
  });
}

console.log(`joined — ${JSON.stringify(await join())}`);

// The chain is the only record, so ask it rather than trusting the reply.
const after = await api(`${shopQuery}&customer=${encodeURIComponent(customer)}`);
assert.equal(
  after.card.balance,
  before.welcome,
  `expected the welcome stamp (${before.welcome}), got ${after.card.balance}`,
);
assert.ok(
  after.customers.some(([who]) => who === customer),
  'the customer is not on the shop books',
);

// And the welcome stamp cannot be farmed: a properly signed second join still has to bounce.
await assert.rejects(join, /already have this card/, 'the same phone enrolled twice');

console.log(`\nenroll smoke ok — ${customer} holds ${after.card.balance}/${after.card.goal}`);
