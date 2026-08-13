import { createHash, createHmac, createPrivateKey, createPublicKey, timingSafeEqual } from 'crypto';
import {
  Account,
  JsonRpcProvider,
  KeyPair,
  KeyPairSigner,
  PublicKey,
  Signature,
  actions,
  baseEncode,
  buildDelegateAction,
  encodeDelegateAction,
  getTransactionLastResult,
  keyToImplicitAddress,
} from 'near-api-js';
// near-api-js@7.2 declares SignedDelegate in its types but does not export it at runtime, and
// nothing downstream does an instanceof — a plain object of the same shape is what gets consumed.
import type { KeyPairString, SignedDelegate } from 'near-api-js';
// Shared with the browser: gas is inside the bytes a device signs and is never sent on the wire.
import { GAS } from './meta-tx.ts';

// The platform signs and funds everything: merchants never hold NEAR nor pay gas, and customers
// only hold a key in their browser. There is no database — the chain is the database, and every
// store account id is derived from the merchant's login id, so nothing has to be looked up.
const NETWORK = process.env.NEAR_NETWORK ?? 'testnet';
// rpc.*.near.org is deprecated; FastNEAR's free tier needs no key.
const RPC = NETWORK === 'mainnet' ? 'https://free.rpc.fastnear.com' : 'https://test.rpc.fastnear.com';
/** Transferring to an implicit account is what creates it — 182 bytes of storage, plus slack. */
const WAKE = 2n * 10n ** 21n;
/** A shop pays ~100 bytes of storage per customer. Don't let it run dry mid-service. */
const FLOOR = 5n * 10n ** 22n;
const TOP_UP = 10n ** 23n;

/** The only methods that ever get signed with the platform key. A gate, not a convention. */
const SHOP_METHODS = [
  'earn',
  'earn_sale',
  'update_config',
  'add_offer',
  'remove_offer',
  'fulfil_claim',
  'set_enroll_hash',
];
/** The only methods that can arrive from a customer's device key. */
const CUSTOMER_METHODS = ['join', 'buy_offer', 'move_card'];

function env(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see .env.local)`);
  return v;
}

const provider = () => new JsonRpcProvider({ url: RPC });
const keyPair = () => KeyPair.fromString(env('PLATFORM_PRIVATE_KEY') as KeyPairString);

/** `s<hash>.<platform>` — same merchant login always lands on the same store account. */
export function storeAccountId(ownerId: string) {
  const hash = createHash('sha256').update(ownerId).digest('hex').slice(0, 16);
  return `s${hash}.${env('PLATFORM_ACCOUNT_ID')}`;
}

export function isShop(accountId: string) {
  const platform = env('PLATFORM_ACCOUNT_ID').replace(/\./g, '\\.');
  return new RegExp(`^s[0-9a-f]{16}\\.${platform}$`).test(accountId);
}

/** Anything a customer names has to be one of ours before the platform spends a yocto on it. */
export function requireShop(accountId: string) {
  if (!isShop(accountId)) throw new Error('That is not a shop on this platform');
  return accountId;
}

// ponytail: one keypair for every store account. Access keys are per (account, public key), so
// each store keeps its own nonce — no bottleneck. Per-store keys only if the platform key
// ever needs rotating without touching every shop.
const signer = () => new KeyPairSigner(keyPair());
const platform = () => new Account(env('PLATFORM_ACCOUNT_ID'), provider(), signer());
const store = (accountId: string) => new Account(accountId, provider(), signer());
const exists = (accountId: string) => store(accountId).getState().then(() => true, () => false);

/* --- The enrolment code ------------------------------------------------------------------- */

/**
 * The code the QR carries. Derived, not stored: the same shop at the same version always yields
 * the same code, so it lives nowhere — not in a database, not on chain, not in the merchant's
 * browser. Rotating it is just bumping the version the contract keeps.
 */
export function enrollCode(shopAccountId: string, version: number) {
  const mac = createHmac('sha256', env('PLATFORM_ENROLL_SECRET'))
    .update(`${shopAccountId}:${version}`)
    .digest();
  return baseEncode(mac);
}

/** What the contract stores. Only ever the hash, so reading the state is not enough to enrol. */
export const enrollHash = (code: string) => createHash('sha256').update(code).digest('base64');

export function checkEnrollCode(shopAccountId: string, version: number, code: string) {
  const want = Buffer.from(enrollCode(shopAccountId, version));
  const got = Buffer.from(code ?? '');
  if (want.length !== got.length || !timingSafeEqual(want, got)) {
    throw new Error('That code is not valid any more');
  }
}

/* --- The till's code: what the customer scans off the merchant's screen -------------------- */

/** Five minutes. A QR left on a screen is still this sale; a photographed one stops being any. */
const SALE_TTL = 5 * 60 * 1000;

export type Sale = { shop: string; amount: number; nonce: number; exp: number };

/**
 * The token in the till's QR. Signed here and nowhere else, so the shop cannot mint its own and a
 * customer cannot invent one. Two independent things have to hold before a sale is credited: this
 * signature, and the contract's own `nonce > last_sale` — the signature says the code is real, the
 * nonce says it has not been spent. Neither alone is enough.
 */
export function saleToken(shop: string, amount: number, nonce = Date.now()) {
  const exp = nonce + SALE_TTL;
  const body = `${amount}.${nonce}.${exp}`;
  return `${body}.${saleMac(shop, body)}`;
}

const saleMac = (shop: string, body: string) =>
  baseEncode(
    // `sale:` keeps this from ever verifying as an enrolment code, and the other way round.
    createHmac('sha256', env('PLATFORM_ENROLL_SECRET')).update(`sale:${shop}:${body}`).digest(),
  );

/** Pure and offline, so `sale-check.mjs` can try to break it without touching the network. */
export function readSaleToken(shop: string, token: string, now = Date.now()): Sale {
  const parts = (token ?? '').split('.');
  if (parts.length !== 4) throw new Error('That is not a till code');
  const [amount, nonce, exp, mac] = parts;
  const want = Buffer.from(saleMac(shop, `${amount}.${nonce}.${exp}`));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) {
    throw new Error('That code was not made by this till');
  }
  if (Number(exp) <= now) throw new Error('That code has expired — ask for a new one');
  return { shop, amount: Number(amount), nonce: Number(nonce), exp: Number(exp) };
}

/* --- The shop's own account --------------------------------------------------------------- */

/**
 * Creates and funds the store's subaccount, points it at the global contract and initialises it
 * with the card design and its first enrolment code — one shot, so a half-built store can never
 * exist and the QR works from the moment the shop does.
 */
export async function openStore(ownerId: string, config: object, reward: string) {
  const accountId = storeAccountId(ownerId);
  // An account with no contract on it is a half-built shop: the subaccount landed and the init
  // reverted. Finish it instead of dying on "already exists" — otherwise that merchant is stuck
  // for good, since `getCounter` reads no shop and setup can never create the one account it needs.
  // A shop that is really open never reaches here: `createStore` refuses first.
  if (!(await exists(accountId))) {
    // 0.1 N covers state (~100 bytes per customer) and the gas the merchant would otherwise pay.
    await platform().createSubAccount({
      accountOrPrefix: accountId,
      publicKey: keyPair().getPublicKey(),
      nearToTransfer: TOP_UP,
    });
  }
  await store(accountId).signAndSendTransaction({
    receiverId: accountId,
    actions: [
      actions.useGlobalContract({ codeHash: env('GLOBAL_CONTRACT_HASH') }),
      actions.functionCall(
        'init',
        { config, reward, enroll_hash: enrollHash(enrollCode(accountId, 0)) },
        GAS,
        0n,
      ),
    ],
    throwOnFailure: true,
    // Wait for the init receipt to have *run*, not just for the transaction to be in a block.
    // Without this the very next read finds no contract, the caller reports "you have no shop",
    // and the merchant is sent back to setup — where the account it would create already exists.
    waitUntil: 'EXECUTED_OPTIMISTIC',
  });
  return accountId;
}

/** Deleting the account *is* the delete: contract, config and every balance go with it. */
export function deleteStore(ownerId: string) {
  return store(storeAccountId(ownerId)).deleteAccount(env('PLATFORM_ACCOUNT_ID'));
}

export async function call(accountId: string, methodName: string, args: Record<string, unknown>) {
  if (!SHOP_METHODS.includes(methodName)) throw new Error(`${methodName} is not a shop method`);
  if ((await store(accountId).getBalance()) < FLOOR) {
    await platform().transfer({ receiverId: accountId, amount: TOP_UP });
  }
  return store(accountId).callFunction({ contractId: accountId, methodName, args, gas: GAS });
}

export async function view(accountId: string, method: string, args: Record<string, unknown> = {}) {
  return provider().callFunction({ contractId: accountId, method, args });
}

/* --- The customer's side: their key, their signature, our gas ----------------------------- */

/**
 * Funding an implicit account is what brings it into existence, with the device's key as its
 * full-access key. Idempotent, and it costs the platform real money — so callers check the
 * enrolment code first.
 */
/** The account a device key names, whether or not it has been funded into existence yet. */
export const implicitAccountId = (publicKey: string) =>
  keyToImplicitAddress(PublicKey.fromString(publicKey));

export async function wake(publicKey: string) {
  const accountId = implicitAccountId(publicKey);
  if (!(await exists(accountId))) {
    await platform().transfer({ receiverId: accountId, amount: WAKE });
  }
  return accountId;
}

/**
 * The key a login owns. Derived, not stored, exactly like the enrolment code: the same login
 * always gets the same key back, on any phone, and there is still no database. That is the whole
 * of "keep my card" — the account is an ordinary implicit one, so nothing downstream changes.
 *
 * Custodial, like the shops': whoever holds the platform secret can re-derive this. The trade is
 * the same one the shops already made, and it buys a card that survives a lost phone.
 */
export function loginKey(userId: string) {
  const seed = createHmac('sha256', env('PLATFORM_ENROLL_SECRET')).update(`card:${userId}`).digest();
  // Node will not derive a public key from a raw seed, but it will from a JWK — and it ignores
  // `x` on a private one. Two lines instead of a curve library.
  const jwk = { kty: 'OKP' as const, crv: 'Ed25519', d: seed.toString('base64url'), x: '' };
  const { x } = createPublicKey(createPrivateKey({ key: jwk, format: 'jwk' })).export({ format: 'jwk' });
  // A NEAR ed25519 secret key is the seed followed by the public key it implies.
  const secretKey = `ed25519:${baseEncode(Buffer.concat([seed, Buffer.from(x!, 'base64url')]))}`;
  return { secretKey, publicKey: KeyPair.fromString(secretKey as KeyPairString).getPublicKey().toString() };
}

export type Relayed = {
  shop: string;
  method: string;
  /** The exact JSON string the device signed. Never re-serialised here. */
  args: string;
  publicKey: string;
  nonce: string;
  maxBlockHeight: string;
  /** base64 ed25519 over sha256 of the borsh-encoded delegate action. */
  signature: string;
};

/**
 * Everything that must hold before the platform spends a yocto — no network, so `relay-check.mjs`
 * can exercise it. The delegate action is *rebuilt here* out of whitelisted parts, so a method
 * outside the list cannot be submitted however the request is phrased, and the signature is checked
 * against the rebuild rather than trusted, so nothing is paid for to find out on chain.
 */
export function relayed(r: Relayed): SignedDelegate {
  if (!CUSTOMER_METHODS.includes(r.method)) throw new Error(`${r.method} is not a customer method`);
  const publicKey = PublicKey.fromString(r.publicKey);
  const delegateAction = buildDelegateAction({
    senderId: keyToImplicitAddress(publicKey),
    receiverId: requireShop(r.shop),
    actions: [actions.functionCall(r.method, new TextEncoder().encode(r.args), GAS, 0n)],
    nonce: BigInt(r.nonce),
    maxBlockHeight: BigInt(r.maxBlockHeight),
    publicKey,
  });
  const signature = Buffer.from(r.signature, 'base64');
  const hash = createHash('sha256').update(encodeDelegateAction(delegateAction)).digest();
  if (!publicKey.verify(hash, signature)) throw new Error('That signature does not match');
  return {
    delegateAction,
    signature: new Signature({ keyType: publicKey.keyType, data: signature }),
  } as SignedDelegate;
}

export async function relay(r: Relayed) {
  return getTransactionLastResult(await platform().relayMetaTransaction(relayed(r)));
}
