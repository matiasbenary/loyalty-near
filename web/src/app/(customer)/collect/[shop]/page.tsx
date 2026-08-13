'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { ShopView } from '@/lib/contract';
import { collect } from '@/lib/customer';
import { GiftIcon } from '@/components/ui';
import { Arrival, NoCard, Waiting } from '@/components/arrival';

/**
 * What the till's QR opens. The customer scans instead of handing anything over, and the sale is
 * on their card before they have put the phone away. Works on a phone that has never been here:
 * the same call that credits the sale is the one that gives them the card.
 */
type Stage = 'reading' | 'landing' | 'done' | 'refused' | 'failed';

/**
 * Failures a retry cannot fix, in words a customer standing at a till can act on. Anything
 * unmatched is treated as a blip and offered a retry — the sale is real, it just did not arrive.
 */
const REFUSED: [RegExp, string][] = [
  [/already been used/i, 'That code was already used. Ask the counter to show a new one.'],
  [/expired/i, 'That code has expired. Ask the counter to show a new one.'],
  [/not made by this till|not a till code/i, 'That is not a valid code from this shop.'],
  [/not a shop|does not exist|MethodNotFound/i, 'That shop is not handing out stamps.'],
];

export default function CollectPage() {
  const shop = String(useParams().shop ?? '');
  const [view, setView] = useState<ShopView | null>(null);
  const [balance, setBalance] = useState(0);
  const [stage, setStage] = useState<Stage>('reading');
  const [error, setError] = useState('');

  const run = useCallback(async () => {
    setStage('reading');
    setError('');
    // Straight off the address bar: this page is client-only and the token is this request's alone.
    const token = new URLSearchParams(window.location.search).get('t') ?? '';
    if (!token) {
      setError('That link is missing its code. Scan the QR at the counter again.');
      return setStage('refused');
    }
    try {
      // The shop's own read needs no login, so the card can go up before the sale lands on it.
      const res = await fetch(`/api/relay?shop=${encodeURIComponent(shop)}`);
      const found = (await res.json()) as ShopView | null;
      if (!res.ok) throw new Error((found as unknown as { error: string })?.error ?? res.statusText);
      if (!found) {
        setError('That shop is not here any more.');
        return setStage('refused');
      }
      setView(found);
      setStage('landing');

      const held = await collect(shop, token);
      setView(held);
      setBalance(held.card?.balance ?? 0);
      setStage('done');
    } catch (e) {
      const message = (e as Error).message;
      const refused = REFUSED.find(([pattern]) => pattern.test(message));
      setError(refused ? refused[1] : message);
      setStage(refused ? 'refused' : 'failed');
    }
  }, [shop]);

  useEffect(() => {
    run();
  }, [run]);

  if (stage === 'reading') return <Waiting />;

  if (stage === 'refused' || stage === 'failed' || !view)
    return (
      <NoCard
        title="Nothing collected"
        message={error}
        onRetry={stage === 'failed' ? run : undefined}
      />
    );

  const done = stage === 'done';
  const goal = view.config.goal;

  return (
    <Arrival
      label={view.config.name}
      title={done ? 'Stamped' : 'Collecting…'}
      config={view.config}
      balance={balance}
      reward={view.offers.find((o) => o.cost === goal)?.title}
      landed={done}
      status={
        !done ? (
          <span className="text-ink-2">Putting it on your card…</span>
        ) : view.card?.can_redeem ? (
          <span className="flex items-center gap-2 font-medium text-accent">
            <GiftIcon />A full card — claim it on your card page
          </span>
        ) : (
          <>
            <span className="tnum font-semibold">{Math.max(0, goal - balance)}</span>
            <span className="text-ink-2"> to go</span>
          </>
        )
      }
    />
  );
}
