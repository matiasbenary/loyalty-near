import {
  call,
  checkEnrollCode,
  deleteStore,
  enrollCode,
  enrollHash,
  implicitAccountId,
  isShop,
  loginKey,
  openStore,
  readSaleToken,
  requireShop,
  saleToken,
  storeAccountId,
  view,
  wake,
} from './relayer.ts';

// Server only: this pulls in the relayer, and the relayer holds the platform's key. A *value*
// imported from here lands the whole NEAR SDK in a browser bundle — client code takes types from
// this file and nothing else. Anything both sides need lives in a client-safe module instead.

// The shop's account id is what the contract lives on, so claims and the customer's own reads are
// keyed by it rather than by the merchant's login.
export { enrollCode, readSaleToken, requireShop, storeAccountId };

/** Mirrors the contract's own types — the chain is the only store of record. */
export type CardConfig = {
  name: string;
  color: string;
  icon: string;
  /** Stamps that fill the card, and what the reward on the board costs. */
  goal: number;
};

export type Card = { balance: number; goal: number; can_redeem: boolean };

/** Anything a customer can claim, the card's own reward included. `stock: null` is unlimited. */
export type Offer = { id: number; title: string; cost: number; stock: number | null };

/** A paid-for offer, waiting at the counter. */
export type Claim = { id: number; customer: string; title: string; cost: number; fulfilled: boolean };

export type Counter = {
  config: CardConfig;
  customers: [string, number][];
  card: Card | null;
  /** Cheapest first. */
  offers: Offer[];
  pending_claims: number;
  /** What enrolling grants. */
  welcome: number;
  enroll_version: number;
  /** The last till code collected. Watching it change is how the counter knows a sale landed. */
  last_sale: number;
};
/** A store exists iff its derived account has the contract on it. */
export async function getCounter(ownerId: string, customer?: string | null): Promise<Counter | null> {
  try {
    const counter = (await view(storeAccountId(ownerId), 'get_counter', {
      customer: customer || null,
    })) as Counter;
    // ponytail: a store on an older deploy answers without the marketplace fields; screens read
    // them as plain lists. Drop this once every store account runs the current contract.
    return { ...counter, offers: counter.offers ?? [], pending_claims: counter.pending_claims ?? 0 };
  } catch (e) {
    // No account, or an account with no contract yet: this merchant has no shop.
    if (/does not exist|CodeDoesNotExist|MethodNotFound/i.test(String(e))) return null;
    throw e;
  }
}

/** `reward` goes up as the shop's first offer, so the board is never empty. */
export async function createStore(ownerId: string, config: CardConfig, reward: string) {
  if (await getCounter(ownerId)) throw new Error('You already have a store');
  await openStore(ownerId, config, reward);
  return getCounter(ownerId);
}

export function updateConfig(ownerId: string, config: CardConfig) {
  return call(storeAccountId(ownerId), 'update_config', { config });
}

/** Irreversible: there is no archive, the state only ever lived on the account. */
export async function closeStore(ownerId: string) {
  if (!(await getCounter(ownerId))) throw new Error('You have no store to close');
  await deleteStore(ownerId);
  return null;
}

/** One stamp — the contract has no other size, so neither does this. */
export async function earn(ownerId: string, customer: string) {
  await call(storeAccountId(ownerId), 'earn', { customer });
  return (await getCounter(ownerId, customer))!.card!;
}

/* --- The board ----------------------------------------------------------------------------- */

export const addOffer = (ownerId: string, title: string, cost: number, stock: number | null) =>
  call(storeAccountId(ownerId), 'add_offer', { title, cost, stock });

export const removeOffer = (ownerId: string, id: number) =>
  call(storeAccountId(ownerId), 'remove_offer', { id });

export const fulfilClaim = (ownerId: string, id: number) =>
  call(storeAccountId(ownerId), 'fulfil_claim', { id });

export const getClaims = (shopAccountId: string, customer?: string | null) =>
  view(requireShop(shopAccountId), 'get_claims', { customer: customer || null }) as Promise<Claim[]>;

/** The shop's whole queue, for the merchant behind the counter. */
export const getShopClaims = (ownerId: string) =>
  view(storeAccountId(ownerId), 'get_claims', { customer: null }) as Promise<Claim[]>;

/* --- Enrolment ---------------------------------------------------------------------------- */

/** The code in the shop's current QR. Recomputed on demand, which is why none is ever stored. */
export async function currentEnrollCode(ownerId: string) {
  const shop = storeAccountId(ownerId);
  const counter = await getCounter(ownerId);
  if (!counter) throw new Error('You have no store yet');
  return enrollCode(shop, counter.enroll_version);
}

/** Invalidates the printed QR. The contract bumps the version itself, so derive for the next one. */
export async function rotateEnrollCode(ownerId: string) {
  const shop = storeAccountId(ownerId);
  const counter = await getCounter(ownerId);
  if (!counter) throw new Error('You have no store yet');
  const code = enrollCode(shop, counter.enroll_version + 1);
  await call(shop, 'set_enroll_hash', { hash: enrollHash(code) });
  return code;
}

/* --- What a customer can reach without a login -------------------------------------------- */

/** The shop as its customers see it: the card, and whatever this one has already bought. */
export type ShopView = Counter & { claims: Claim[] };

/** A customer knows the shop's account id from the QR, never the merchant's login. */
export async function getShop(shopAccountId: string, customer?: string | null): Promise<ShopView | null> {
  // To someone holding the card, a shop that was never ours and a shop that has closed are the
  // same thing: gone. Reading is free, so this is `null` rather than an error the holder cannot
  // act on or clear. Only `wake` still refuses outright — that one spends money.
  if (!isShop(shopAccountId)) return null;
  try {
    const shop = (await view(shopAccountId, 'get_counter', {
      customer: customer || null,
    })) as Counter;
    // A card is never read without what its holder is owed at the counter.
    return { ...shop, claims: customer ? await getClaims(shopAccountId, customer) : [] };
  } catch (e) {
    if (/does not exist|CodeDoesNotExist|MethodNotFound/i.test(String(e))) return null;
    throw e;
  }
}

/* --- The till's QR -------------------------------------------------------------------------- */

/** What the merchant's screen shows. Nothing is written yet — a sale exists once it is scanned. */
export async function openSale(ownerId: string, amount: number) {
  if (!(amount > 0)) throw new Error('amount must be positive');
  const shop = storeAccountId(ownerId);
  return { shop, token: saleToken(shop, Math.round(amount)) };
}

/**
 * The customer scanned it. The signature proves the code is the till's; the contract refuses any
 * nonce it has already seen, which is what stops the same QR being used twice or photographed.
 * Credited by the platform as the shop, so the customer needs no key and no login to be paid.
 */
export async function collectSale(shopAccountId: string, token: string, publicKey: string) {
  if (!isShop(shopAccountId)) throw new Error('That shop does not exist');
  const sale = readSaleToken(shopAccountId, token);
  const customer = implicitAccountId(publicKey);
  await call(shopAccountId, 'earn_sale', { customer, amount: sale.amount, nonce: sale.nonce });
  // The balance is the contract's own map, so it lands whether or not the account exists yet.
  // Waking it is what lets them spend it later — and only a sale that really happened pays for it.
  await wake(publicKey);
  return getShop(shopAccountId, customer);
}

/* --- Keeping a card past the phone it is on ------------------------------------------------- */

/**
 * The account a logged-in customer owns, woken so it can sign for itself. Handing the key down to
 * the browser is the point: from there on the card behaves like any other, and the login is only
 * ever needed again on a new phone.
 */
export async function cardAccount(userId: string) {
  const { secretKey, publicKey } = loginKey(userId);
  return { secretKey, accountId: await wake(publicKey) };
}

/** Creating the customer's account costs the platform, so the QR code is checked before it does. */
export async function wakeCustomer(shopAccountId: string, code: string, publicKey: string) {
  const shop = await getShop(shopAccountId);
  if (!shop) throw new Error('That shop does not exist');
  checkEnrollCode(shopAccountId, shop.enroll_version, code);
  return { accountId: await wake(publicKey) };
}
