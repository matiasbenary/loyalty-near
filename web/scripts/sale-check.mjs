// The till's QR is a bearer credential: whoever holds it collects the sale. Two things stop it
// being abused, and this file tries to break both of them.
//
//   node --experimental-strip-types scripts/sale-check.mjs
//
// The signature says the code is really the till's — nothing else can mint one, and nothing about
// it can be edited after the fact. The contract's `nonce > last_sale` says it has not been spent,
// and that half is covered by the contract's own tests (`a_photographed_qr_dies_at_the_next_sale`).
// What is left over, and lives only here, is expiry and forgery.
//
// No testnet, no funds, no dev server — pure HMAC.
import assert from 'node:assert/strict';

const SHOP = 's0123456789abcdef.platform.testnet';
const OTHER = 'sfedcba9876543210.platform.testnet';

process.env.PLATFORM_ACCOUNT_ID = 'platform.testnet';
process.env.PLATFORM_ENROLL_SECRET = 'a-secret-that-only-the-relay-has';
const { saleToken, readSaleToken, enrollCode } = await import('../src/lib/relayer.ts');

const refuses = (label, fn, expected) =>
  assert.throws(fn, (e) => (assert.match(e.message, expected), true), label);

const NOW = 1_700_000_000_000;
const token = saleToken(SHOP, 12, NOW);

// The happy path: what the till showed is what the relay reads back.
const sale = readSaleToken(SHOP, token, NOW + 1000);
assert.deepEqual(sale, { shop: SHOP, amount: 12, nonce: NOW, exp: NOW + 300_000 }, 'round trip');

// Every field is inside the signature, so none of them can be edited on the way.
const [amount, nonce, exp, mac] = token.split('.');
refuses('a bigger amount', () => readSaleToken(SHOP, `999.${nonce}.${exp}.${mac}`, NOW), /not made by this till/);
refuses('a later nonce', () => readSaleToken(SHOP, `${amount}.${NOW + 1}.${exp}.${mac}`, NOW), /not made by this till/);
refuses('a longer life', () => readSaleToken(SHOP, `${amount}.${nonce}.${NOW + 10 ** 9}.${mac}`, NOW), /not made by this till/);
refuses('a forged mac', () => readSaleToken(SHOP, `${amount}.${nonce}.${exp}.deadbeef`, NOW), /not made by this till/);
refuses('junk', () => readSaleToken(SHOP, 'nonsense', NOW), /not a till code/);
refuses('nothing at all', () => readSaleToken(SHOP, '', NOW), /not a till code/);

// A code is one shop's. Another shop cannot collect a sale made at this one.
refuses('another shop', () => readSaleToken(OTHER, token, NOW), /not made by this till/);

// A photographed QR is dead five minutes on, whether or not any other sale has happened. The
// contract's nonce check is the other half of this, and it does not depend on a clock.
refuses('an expired code', () => readSaleToken(SHOP, token, NOW + 300_001), /expired/);
assert.ok(readSaleToken(SHOP, token, NOW + 299_999), 'still good a second before expiry');

// The two kinds of code share a secret, so they must not share a namespace: an enrolment code must
// never verify as a sale, or a QR taped to the counter would credit points on every scan, forever.
refuses(
  'an enrolment code used as a sale',
  () => readSaleToken(SHOP, enrollCode(SHOP, 0), NOW),
  /not a till code|not made by this till/,
);

console.log('sale-check: ok');
