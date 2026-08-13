'use client';
import { Account, JsonRpcProvider, KeyPair, KeyPairSigner, actions, keyToImplicitAddress } from 'near-api-js';
import type { KeyPairString } from 'near-api-js';
// Types only — a value import here would drag the server-only relayer into the browser bundle.
import type { Card, Claim, ShopView } from './contract';
// The relay rebuilds what this signs byte for byte, so both read the same two constants.
import { GAS, TTL } from './meta-tx.ts';

const NETWORK = process.env.NEXT_PUBLIC_NEAR_NETWORK ?? 'testnet';
// rpc.*.near.org is deprecated; FastNEAR's free tier needs no key.
const RPC = NETWORK === 'mainnet' ? 'https://free.rpc.fastnear.com' : 'https://test.rpc.fastnear.com';
const KEY = 'loyalty.device-key';
const SHOPS = 'loyalty.shops';

/**
 * The customer's identity, and the whole of it: one ed25519 key in this browser. The account it
 * names is implicit, and exists from the moment the relay funds it. No login, nothing to remember
 * — and no way back if the phone is lost. That trade is the point.
 */
function deviceKey() {
  const saved = localStorage.getItem(KEY);
  if (saved) return KeyPair.fromString(saved as KeyPairString);
  const keyPair = KeyPair.fromRandom('ed25519');
  localStorage.setItem(KEY, keyPair.toString());
  return keyPair;
}

/** Has this browser been given a card before? Does not mint a key just to find out. */
export const hasCard = () => !!localStorage.getItem(KEY);

/**
 * One key can hold cards at any number of shops, and nothing on chain lists them: the account is
 * only ever looked up per shop. So the phone keeps the list — it is the only thing that knows.
 */
export const myShops = (): string[] => JSON.parse(localStorage.getItem(SHOPS) ?? '[]');

const rememberShop = (shop: string) =>
  localStorage.setItem(SHOPS, JSON.stringify([...new Set([...myShops(), shop])]));

/** A shop that no longer answers is off the list for good, or the phone asks after it forever. */
export const forgetShop = (shop: string) =>
  localStorage.setItem(SHOPS, JSON.stringify(myShops().filter((s) => s !== shop)));

export const myAccountId = () => keyToImplicitAddress(deviceKey().getPublicKey());

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function post(body: object, token?: string) {
  const res = await fetch('/api/relay', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data;
}

/** One call on the shop, signed by this device. The platform pays for it, and only pays. */
async function send(shop: string, method: 'join' | 'buy_offer' | 'move_card', args: object) {
  const keyPair = deviceKey();
  const account = new Account(
    keyToImplicitAddress(keyPair.getPublicKey()),
    new JsonRpcProvider({ url: RPC }),
    new KeyPairSigner(keyPair),
  );
  // The args travel as the exact string that was signed, so JSON key order never comes into it.
  const json = JSON.stringify(args);
  const { signedDelegate } = await account.createSignedMetaTransaction({
    receiverId: shop,
    actions: [actions.functionCall(method, new TextEncoder().encode(json), GAS, 0n)],
    blockHeightTtl: TTL,
  });
  const { delegateAction } = signedDelegate;
  return post({
    action: 'relay',
    shop,
    method,
    args: json,
    publicKey: delegateAction.publicKey.toString(),
    nonce: delegateAction.nonce.toString(),
    maxBlockHeight: delegateAction.maxBlockHeight.toString(),
    signature: toBase64(signedDelegate.signature.signature!.data),
  });
}

/** The QR: brings the account into being if this is the first visit ever, then takes the card. */
export async function join(shop: string, code: string): Promise<Card> {
  await post({ action: 'wake', shop, code, publicKey: deviceKey().getPublicKey().toString() });
  const card = (await send(shop, 'join', { code })) as Card;
  rememberShop(shop);
  return card;
}

/** Enrolled elsewhere, or on another phone: the card is theirs, this list just had not seen it. */
export const alsoRemember = rememberShop;

/**
 * The till showed a QR and this phone scanned it. No signature is needed — the code itself is the
 * authorisation, and the shop is the one crediting — so this works on a phone that has never been
 * here before, and the card it lands on is created by the same call.
 */
export async function collect(shop: string, token: string) {
  const held = await post({
    action: 'collect',
    shop,
    token,
    publicKey: deviceKey().getPublicKey().toString(),
  });
  rememberShop(shop);
  return held as ShopView;
}

export const buyOffer = (shop: string, id: number) => send(shop, 'buy_offer', { id }) as Promise<Claim>;

/**
 * The card off this phone and onto the account the login owns — the one way back after a lost
 * phone, since the device key exists nowhere else. Every shop moves on the old key's signature,
 * and only once they are all through does this browser start using the new one: a tab closed
 * halfway leaves a phone that still shows a card, and running it again finishes the job.
 */
export async function keepCard(token: string) {
  const { secretKey, accountId } = (await post({ action: 'keep' }, token)) as {
    secretKey: string;
    accountId: string;
  };
  // Already this login's card — a second phone logging in, or a rerun after a half-done move.
  if (accountId !== myAccountId()) {
    for (const shop of myShops()) await send(shop, 'move_card', { to: accountId });
    localStorage.setItem(KEY, secretKey);
  }
  return accountId;
}
