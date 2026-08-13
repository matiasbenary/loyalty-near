// The one thing in the relay that can break silently: the browser signs a delegate action, and the
// server rebuilds it from the declared intent. If those two ever stop producing identical bytes,
// every customer call fails with a signature error and nothing says why.
//
//   node scripts/relay-check.mjs
//
// No testnet, no funds, no dev server — this is pure serialisation and signing.
import assert from 'node:assert/strict';
import { KeyPair, KeyPairSigner, actions, buildDelegateAction, keyToImplicitAddress } from 'near-api-js';

const SHOP = 's0123456789abcdef.platform.testnet';

// The one declaration both sides of the wire read. Imported rather than restated, so this file
// cannot quietly become a third copy that agrees with neither.
const { GAS } = await import('../src/lib/meta-tx.ts');

// The only thing the rebuild needs from the environment is which platform owns the shops.
process.env.PLATFORM_ACCOUNT_ID = 'platform.testnet';
const { relayed } = await import('../src/lib/relayer.ts');

/** What src/lib/customer.ts does, minus the RPC lookups for nonce and block height. */
async function signOnDevice(method, args) {
  const keyPair = KeyPair.fromRandom('ed25519');
  const publicKey = keyPair.getPublicKey();
  const json = JSON.stringify(args);
  const delegateAction = buildDelegateAction({
    senderId: keyToImplicitAddress(publicKey),
    receiverId: SHOP,
    actions: [actions.functionCall(method, new TextEncoder().encode(json), GAS, 0n)],
    nonce: 42n,
    maxBlockHeight: 1000n,
    publicKey,
  });
  const { signedDelegate } = await new KeyPairSigner(keyPair).signDelegateAction(delegateAction);
  return {
    shop: SHOP,
    method,
    args: json,
    publicKey: publicKey.toString(),
    nonce: '42',
    maxBlockHeight: '1000',
    signature: Buffer.from(signedDelegate.signature.signature.data).toString('base64'),
  };
}

// A device signature survives the round trip through the wire format and the rebuild.
const join = await signOnDevice('join', { code: 'abc123' });
assert.ok(relayed(join).delegateAction, 'the rebuilt join does not match what the device signed');

const buy = await signOnDevice('buy_offer', { id: 7 });
assert.ok(relayed(buy).delegateAction, 'the rebuilt buy_offer does not match what the device signed');

// Tampering with any signed field has to fail here, not burn gas finding out on chain.
const mismatch = /signature does not match/;
assert.throws(() => relayed({ ...join, args: JSON.stringify({ code: 'guessed' }) }), mismatch);
assert.throws(() => relayed({ ...join, method: 'buy_offer' }), mismatch);
assert.throws(() => relayed({ ...join, nonce: '43' }), mismatch);
assert.throws(() => relayed({ ...join, maxBlockHeight: '99999' }), mismatch);

/*
 * Recorded off a real browser buying a real offer through src/lib/customer.ts. Everything above
 * re-signs here in node with this file's own constants, so it can only ever prove the server agrees
 * with itself. These bytes came from the other side of the wire instead, which makes them the one
 * assert here with an independent source of truth: if it fails, the rebuild has moved away from what
 * a browser actually sends, and re-recording it to make it pass is exactly the wrong fix.
 */
const recorded = {
  shop: SHOP,
  method: 'buy_offer',
  args: '{"id":2}',
  publicKey: 'ed25519:3AE1JooFK99dd9JXHSe2eHYpCg6UNcJL4edXhFc873ia',
  nonce: '43',
  maxBlockHeight: '220',
  signature: 'UpGKwHa2084sfJjreeNHRXu3oYMwkYoJlS4rZKwEZVEtz38IFLXBBqJgt16/wfgHJyecLfnC84PbbszetkMXAg==',
};
try {
  assert.equal(
    relayed(recorded).delegateAction.senderId,
    '20144e677a89128ed454424929a25ac9fb8138f8d8f9b0c28707a90bae020e73',
  );
} catch (cause) {
  throw new Error(
    'The rebuild no longer matches what a real browser signed. Something in the signed bytes moved ' +
      '— GAS in src/lib/meta-tx.ts, the action shape, or the wire format. Every customer call is ' +
      'broken right now. Do not re-record this fixture to make it pass.',
    { cause },
  );
}
// Paying for a cheap offer and taking a dearer one is the attack this pays for.
assert.throws(() => relayed({ ...recorded, args: '{"id":3}' }), mismatch);

// Methods outside the customer's two are refused before anything is built.
assert.throws(() => relayed({ ...join, method: 'earn' }), /not a customer method/);
assert.throws(() => relayed({ ...join, method: 'set_welcome' }), /not a customer method/);

// So is any receiver that is not a shop on this platform.
for (const shop of ['platform.testnet', 'evil.testnet', 'sZZZZ.platform.testnet', `s0123456789abcdef.other.testnet`]) {
  assert.throws(() => relayed({ ...join, shop }), /not a shop on this platform/, `accepted ${shop}`);
}

console.log('relay check ok — device signatures survive the rebuild, tampering does not');
