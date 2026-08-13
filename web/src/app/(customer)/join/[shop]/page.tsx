'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { ShopView } from '@/lib/contract';
import { alsoRemember, join, myAccountId } from '@/lib/customer';
import { Arrival, NoCard, Waiting } from '@/components/arrival';

/**
 * What the QR on the counter opens, and the only screen a new customer ever sees. No login, no
 * form, no tap: the card is on screen before the first stamp lands on it, and the stamp is the
 * whole event.
 */
type Stage = 'reading' | 'stamping' | 'done' | 'already' | 'refused' | 'failed';

/**
 * Failures a retry cannot fix, in words a customer standing at a till can act on — the relay's own
 * wording is for us, not for them. Anything unmatched is treated as a blip and offered a retry.
 */
const REFUSED: [RegExp, string][] = [
  [/not valid any more/i, 'That QR is out of date. Ask at the counter for the new one.'],
  [/not handing out/i, 'This shop is not handing out cards yet.'],
  [/not a shop|does not exist|MethodNotFound/i, 'That shop is not handing out cards.'],
];

export default function JoinPage() {
  const shop = String(useParams().shop ?? '');
  const [view, setView] = useState<ShopView | null>(null);
  const [balance, setBalance] = useState(0);
  const [stage, setStage] = useState<Stage>('reading');
  const [error, setError] = useState('');

  const run = useCallback(async () => {
    setStage('reading');
    setError('');
    // Read from the address bar rather than useSearchParams: this page is client-only anyway, and
    // the code is nobody's business but this request's.
    const code = new URLSearchParams(window.location.search).get('c') ?? '';
    // Nothing to ask the network if the link arrived without its code.
    if (!code) {
      setError('That link is missing its code. Scan the QR on the counter again.');
      return setStage('refused');
    }
    try {
      const me = myAccountId();
      const res = await fetch(`/api/relay?shop=${encodeURIComponent(shop)}&customer=${me}`);
      const found = (await res.json()) as ShopView | null;
      if (!res.ok) throw new Error((found as unknown as { error: string })?.error ?? res.statusText);
      if (!found) {
        setError('That shop is not here any more.');
        return setStage('refused');
      }
      // The card, at whatever this device already holds, goes up now — the stamp lands on it.
      setView(found);
      setBalance(found.card?.balance ?? 0);
      setStage('stamping');
      setBalance((await join(shop, code)).balance);
      setStage('done');
    } catch (e) {
      const message = (e as Error).message;
      if (/already have this card/i.test(message)) {
        alsoRemember(shop);
        return setStage('already');
      }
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
      <NoCard title="No card here" message={error} onRetry={stage === 'failed' ? run : undefined} />
    );

  const already = stage === 'already';
  const welcomed = view.welcome > 0;

  return (
    <Arrival
      label={already ? 'You collect here' : 'Your new card'}
      title={already ? 'You already have this one' : view.config.name}
      config={view.config}
      balance={balance}
      reward={view.offers.find((o) => o.cost === view.config.goal)?.title}
      landed={stage === 'done' || already}
      status={
        <span className="text-ink-2">
          {stage === 'stamping'
            ? welcomed
              ? 'Putting the first one on for you…'
              : 'Getting it ready…'
            : already
              ? 'Nothing to do — keep collecting.'
              : welcomed
                ? `On the house to start: ${balance} of ${view.config.goal} already collected.`
                : 'It works from your next visit on.'}
        </span>
      }
    />
  );
}
