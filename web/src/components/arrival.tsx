'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import type { CardConfig } from '@/lib/contract';
import { ArrowIcon, Button, Skeleton } from '@/components/ui';
import { LoyaltyCard } from '@/components/card';

/**
 * What a scanned QR opens, whichever one it was: the counter's card, or the till's sale. Both land
 * a customer on the same screen — their card, and one line saying what just happened to it — so the
 * screen lives here once and each route only decides the words and what it calls.
 */

export const Shell = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto w-full max-w-lg px-5 pb-28 pt-10 sm:pt-16">{children}</main>
);

/** Shaped like the card that is about to arrive, so nothing jumps when it does. */
export const Waiting = () => (
  <Shell>
    <Skeleton className="h-3 w-24" />
    <Skeleton className="mt-4 h-11 w-56" />
    <Skeleton className="mt-8 aspect-[1.586] w-full rounded-[18px]" />
  </Shell>
);

/**
 * Nothing landed. A card or a stamp the customer did not get is worse than none, so this never
 * shows a card beside it. `onRetry` only when trying again could actually work.
 */
export function NoCard({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Shell>
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-2">{message}</p>
      {onRetry && (
        <div className="mt-8">
          <Button size="lg" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </Shell>
  );
}

export function Arrival({
  label,
  title,
  config,
  balance,
  reward,
  /** The stamp is on the card. Until then the card is up but nothing has moved. */
  landed,
  status,
}: {
  label: string;
  title: string;
  config: CardConfig;
  balance: number;
  reward?: string;
  landed: boolean;
  status: ReactNode;
}) {
  return (
    <Shell>
      <p className="label">{label}</p>
      <h1 className="mt-3 text-[2.5rem] sm:text-5xl">{title}</h1>

      {/* Keyed on the balance so the stamp is *seen* to arrive rather than just being there. */}
      <div key={balance} className={`mt-8 ${landed ? 'tick' : ''}`}>
        <LoyaltyCard config={config} balance={balance} reward={reward} />
      </div>

      <p className="mt-6 min-h-[3.5rem] text-lg leading-relaxed" role="status">
        {status}
      </p>

      {landed && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={() => (window.location.href = '/card')}>
              Open my card
              <ArrowIcon />
            </Button>
          </div>
          <p className="panel mt-10 px-5 py-4 text-[0.95rem] leading-snug text-ink-2">
            This card lives on this phone. Bookmark{' '}
            <Link href="/card" className="font-medium text-accent underline underline-offset-4">
              /card
            </Link>{' '}
            and show it at the counter — there is nothing to install and no password to remember.
          </p>
        </>
      )}
    </Shell>
  );
}
