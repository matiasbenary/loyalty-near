import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { relay, type Relayed } from '@/lib/relayer';
import {
  addOffer,
  cardAccount,
  closeStore,
  collectSale,
  createStore,
  earn,
  fulfilClaim,
  getCounter,
  getShop,
  getShopClaims,
  openSale,
  removeOffer,
  rotateEnrollCode,
  updateConfig,
  wakeCustomer,
  type CardConfig,
} from '@/lib/contract';

// Every write is a transaction the platform pays for; reads are plain view calls. There is nothing
// else behind this: no database, no cache, no session state. Two roles, two whitelists:
//   the merchant  — proves who they are with Privy, and the platform signs on the shop's account
//   the customer  — has no login at all, signs for themselves, and the platform only pays the gas

type Body = {
  action: string;
  config?: CardConfig;
  reward?: string;
  customer?: string;
  amount?: number;
  title?: string;
  cost?: number;
  stock?: number | null;
  id?: number;
  shop?: string;
  code?: string;
  publicKey?: string;
  token?: string;
};

const who = (b: Body) => {
  const customer = b.customer?.trim();
  if (!customer) throw new Error('Scan or type a customer card');
  return customer;
};

/** The merchant's actions. Anything not in here is not something the relay does. */
const SHOP: Record<string, (ownerId: string, b: Body) => Promise<unknown>> = {
  create: (o, b) => createStore(o, b.config!, b.reward!.trim()),
  close: (o) => closeStore(o),
  config: async (o, b) => {
    await updateConfig(o, b.config!);
    return getCounter(o);
  },
  earn: async (o, b) => ({ card: await earn(o, who(b)) }),
  add_offer: async (o, b) => {
    await addOffer(o, b.title!.trim(), b.cost!, b.stock ?? null);
    return getCounter(o);
  },
  remove_offer: async (o, b) => {
    await removeOffer(o, b.id!);
    return getCounter(o);
  },
  fulfil_claim: async (o, b) => {
    await fulfilClaim(o, b.id!);
    return getCounter(o);
  },
  rotate_code: (o) => rotateEnrollCode(o).then((code) => ({ code })),
  // The one entry here that is not a merchant's: a customer who has just logged in, asking for the
  // key their login owns. Same gate — a Privy user id — so it sits in the same table.
  keep: (userId) => cardAccount(userId),
  // Signing a till code writes nothing: a sale only exists once a customer has scanned it.
  sale: (o, b) => openSale(o, b.amount ?? 1),
};

/** The customer's two, gated by the QR code and by their own signature instead of a login. */
const OPEN: Record<string, (b: Body) => Promise<unknown>> = {
  wake: (b) => wakeCustomer(b.shop!, b.code!, b.publicKey!),
  relay: (b) => relay(b as unknown as Relayed),
  // No login and no signature: the till code the customer scanned is the whole authorisation.
  collect: (b) => collectSale(b.shop!, b.token!, b.publicKey!),
};

async function json(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn());
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

/** `?shop=` is the customer reading their own card; without it, the merchant reading their shop. */
export const GET = (req: Request) => {
  const q = new URL(req.url).searchParams;
  const shop = q.get('shop');
  if (shop) return json(() => getShop(shop, q.get('customer')));
  return json(async () => {
    const ownerId = await requireUser(req);
    // The queue is asked for by name; every other read is the shop itself.
    if (q.get('claims')) return getShopClaims(ownerId);
    return getCounter(ownerId, q.get('customer'));
  });
};

export const POST = (req: Request) =>
  json(async () => {
    const body = (await req.json()) as Body;
    const open = OPEN[body.action];
    if (open) return open(body);
    const run = SHOP[body.action];
    if (!run) throw new Error(`${body.action} is not something the relay does`);
    return run(await requireUser(req), body);
  });
