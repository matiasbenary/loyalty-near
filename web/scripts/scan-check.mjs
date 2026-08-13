// What the stamping screen's one input field must make of whatever gets scanned into it: the
// customer's card, and nothing else.
// Run: node --experimental-strip-types scripts/scan-check.mjs
import assert from 'node:assert/strict';
import { readCard } from '../src/lib/scan.ts';

// Their card QR holds the full URL their phone showed.
assert.equal(readCard('http://localhost:3000/award?card=nino.testnet'), 'nino.testnet');
assert.equal(readCard('https://loyalty.example/award?shop=s&card=' + 'a'.repeat(64)), 'a'.repeat(64));

// A phone that will not scan: the id is read off their screen and typed instead.
assert.equal(readCard('  nino.testnet '), 'nino.testnet');

// Nothing aimed at it yet.
assert.equal(readCard(''), '');
assert.equal(readCard('   '), '');

console.log('scan-check: ok');
