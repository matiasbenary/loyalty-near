'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { Offer, ShopView } from '@/lib/contract';
import { buyOffer, forgetShop, hasCard, myAccountId, myShops } from '@/lib/customer';
import { Alert, Button, CheckIcon, GiftIcon, Panel, Skeleton } from '@/components/ui';
import { LoyaltyCard } from '@/components/card';

/** One device key, any number of shops. Each is read on its own — nothing on chain lists them. */
type Held = ShopView & { shop: string };

export default function CardPage() {
  const [held, setHeld] = useState<Held[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    if (!hasCard()) return setHeld([]);
    try {
      const me = myAccountId();
      const shops = await Promise.all(
        myShops().map(async (shop) => {
          const res = await fetch(`/api/relay?shop=${encodeURIComponent(shop)}&customer=${me}`);
          const view = (await res.json()) as ShopView | null;
          if (!res.ok) throw new Error((view as unknown as { error: string })?.error ?? res.statusText);
          // A shop that closed takes its card with it. Drop it rather than showing a hole, and
          // stop asking after it — nothing the holder can do would ever bring it back.
          if (!view) return forgetShop(shop), null;
          return { ...view, shop };
        }),
      );
      setHeld(shops.filter((s): s is Held => !!s));
    } catch (e) {
      setError((e as Error).message);
      setHeld([]);
    }
  }, []);

  // The stamp is put on from behind the counter while this screen is open — it has to land here
  // on its own. Only while the page is looked at: a card left in a pocket reads nothing.
  // ponytail: polling. An indexer or a websocket if it ever costs anything.
  useEffect(() => {
    load();
    const every = setInterval(() => document.visibilityState === 'visible' && load(), 5000);
    return () => clearInterval(every);
  }, [load]);

  if (!held)
    return (
      <main className="mx-auto w-full max-w-lg px-5 pt-10">
        <Skeleton className="h-10 w-44" />
        <Skeleton className="mt-9 aspect-[1.586] w-full rounded-[18px]" />
        <Skeleton className="mt-5 h-6 w-32" />
      </main>
    );

  return (
    <main className="mx-auto w-full max-w-lg px-5 pb-28 pt-10">
      <h1 className="text-4xl">{held.length > 1 ? 'Your cards' : 'Your card'}</h1>

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {held.length === 0 ? (
        <p className="mt-5 text-lg leading-relaxed text-ink-2">
          Nothing here yet. Scan the QR on a shop&apos;s counter and the card turns up on this page,
          with its first stamp already on it.
        </p>
      ) : (
        <>
          <p className="mt-4 leading-relaxed text-ink-2">
            Show this screen at the counter. It lives on this phone — no app, no password.{' '}
            <Link href="/keep" className="font-medium text-accent underline underline-offset-4">
              Keep it if the phone goes
            </Link>
            .
          </p>

          {/* The other way round: a counter with a scanner reads the card instead of showing a code.
              One QR for the page — the same card is the same account at every shop on it. */}
          <Panel className="mt-7 flex items-center gap-5 p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/qr?card=${encodeURIComponent(myAccountId())}`}
              alt="Your card, for the counter to scan"
              width={112}
              height={112}
              className="size-28 shrink-0 rounded-[10px]"
            />
            <div className="min-w-0">
              <p className="label">Your card</p>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">
                Let them scan this and the stamp lands on whichever card is theirs.
              </p>
              <p className="mt-2 break-all text-[0.65rem] leading-snug text-ink-3">{myAccountId()}</p>
            </div>
          </Panel>

          <ul className="mt-9 flex flex-col gap-14">
            {held.map((h) => (
              <li key={h.shop}>
                <Card held={h} onSpent={load} />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function Card({ held, onSpent }: { held: Held; onSpent: () => Promise<void> }) {
  const balance = held.card?.balance ?? 0;
  const goal = held.config.goal;
  const waiting = held.claims.filter((c) => !c.fulfilled);
  const gone = held.claims.filter((c) => c.fulfilled);
  /* What a full card buys, so the face and the board say the same thing. */
  const reward = held.offers.find((o) => o.cost === goal);
  const [claiming, setClaiming] = useState<number | null>(null);
  /** Kept next to the card it belongs to: a refusal is about this shop, not the whole page. */
  const [refused, setRefused] = useState('');

  /** The one way anything is claimed, whatever it is. */
  const claim = async (offer: Offer) => {
    setRefused('');
    setClaiming(offer.id);
    try {
      await buyOffer(held.shop, offer.id);
      // Stamps down, and it is on the shop's screen — both come back in the same read.
      await onSpent();
    } catch (e) {
      // Not enough stamps, or someone else took the last one. Normal, not a fault.
      setRefused((e as Error).message);
    } finally {
      setClaiming(null);
    }
  };

  return (
    <>
      <LoyaltyCard config={held.config} balance={balance} reward={reward?.title} />

      <p className="mt-5 text-[1.0625rem] leading-relaxed">
        {balance >= goal ? (
          <span className="flex items-center gap-2 font-medium text-accent">
            <GiftIcon />A full card — claim it below
          </span>
        ) : (
          <>
            <span className="tnum font-semibold">{goal - balance}</span> to go
          </>
        )}
      </p>

      {held.offers.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg">What you can get</h2>

          {refused && (
            <div className="mt-4">
              <Alert>{refused}</Alert>
            </div>
          )}

          {/* Every row is the same row: the card's own reward is just the one priced at a full
              card, and it is claimed with the same tap as everything else. */}
          <ul className="mt-4 flex flex-col gap-3">
            {held.offers.map((offer) => {
              const out = offer.stock === 0;
              const short = offer.cost - balance;
              return (
                <li
                  key={offer.id}
                  className={`panel flex items-center gap-4 p-4 ${out || short > 0 ? 'opacity-55' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold leading-tight tracking-[-0.025em]">
                      {offer.title}
                    </p>
                    <p className="tnum mt-1.5 text-sm text-ink-2">
                      {offer.cost} stamps
                      {offer.id === reward?.id && ' · a full card'}
                    </p>
                  </div>
                  {out ? (
                    <span className="shrink-0 text-sm text-ink-3">Sold out</span>
                  ) : short > 0 ? (
                    <span className="tnum shrink-0 text-sm text-ink-3">{short} more to go</span>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={claiming !== null}
                      onClick={() => claim(offer)}
                      className="shrink-0"
                    >
                      {claiming === offer.id ? 'Claiming…' : 'Claim'}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Claiming is the whole act: it is already on the shop's screen waiting to be accepted, so
          there is nothing here to show anybody and nothing left to do but pick it up. */}
      {waiting.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg">Waiting at the counter</h2>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">
            {waiting.length > 1 ? 'These are' : 'This is'} on the shop&apos;s screen. Just ask for{' '}
            {waiting.length > 1 ? 'them' : 'it'}.
          </p>
          <ul className="mt-4 flex flex-col gap-3">
            {waiting.map((c) => (
              <li key={c.id} className="panel p-4">
                <p className="font-display text-lg font-bold leading-tight tracking-[-0.025em]">
                  {c.title}
                </p>
                <p className="tnum mt-1.5 text-sm text-ink-2">Paid {c.cost} stamps</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {gone.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg">Already picked up</h2>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {gone.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3 text-ink-3">
                <CheckIcon />
                <span className="truncate line-through">{c.title}</span>
                <span className="tnum ml-auto shrink-0 text-sm">{c.cost}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
