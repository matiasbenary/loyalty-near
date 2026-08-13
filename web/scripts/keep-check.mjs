// The key a login owns is derived, never stored — so if this derivation ever drifts, every card
// that was moved onto a login becomes unreachable and nothing can bring it back.
//
//   node --experimental-strip-types scripts/keep-check.mjs
//
// No testnet, no funds, no dev server: seed in, keypair out.
import assert from 'node:assert/strict';
import { KeyPair, keyToImplicitAddress } from 'near-api-js';

process.env.PLATFORM_ENROLL_SECRET = 'test-secret';
const { loginKey } = await import('../src/lib/relayer.ts');

const a = loginKey('did:privy:abc');
const b = loginKey('did:privy:abc');
assert.deepEqual(a, b, 'the same login must always get the same key back');
assert.notEqual(loginKey('did:privy:xyz').secretKey, a.secretKey, 'two logins, two keys');

// The secret key has to round-trip through near-api-js, or nothing can be signed with it.
const keyPair = KeyPair.fromString(a.secretKey);
assert.equal(keyPair.getPublicKey().toString(), a.publicKey, 'the public half must match the seed');
const message = Buffer.from('a delegate action, near enough');
assert(keyPair.verify(message, keyPair.sign(message).signature), 'and it must actually sign');
assert.match(keyToImplicitAddress(keyPair.getPublicKey()), /^[0-9a-f]{64}$/);

// The secret is what separates one platform's logins from another's.
process.env.PLATFORM_ENROLL_SECRET = 'a-different-secret';
assert.notEqual(loginKey('did:privy:abc').secretKey, a.secretKey, 'the platform secret must matter');

console.log('ok — a login always derives its own one key, and it signs');
