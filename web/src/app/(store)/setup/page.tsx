'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CardConfig, Counter } from '@/lib/contract';
import { useShop } from '@/lib/shop';
import { BuildCard, NameShop, blank } from '@/components/build-card';
import { Alert, Button, Skeleton } from '@/components/ui';

/** Two steps, and then the shop exists — in one transaction, so a half-built one never can. */
export default function SetupPage() {
  const { ready, authenticated, login, shop, error, busy, send } = useShop();
  const router = useRouter();
  /** Held here until the card is finished: nothing is created until both steps are done. */
  const [name, setName] = useState('');

  // Already open for business: there is nothing to set up.
  useEffect(() => {
    if (shop) router.replace('/back-room');
  }, [shop, router]);

  const create = async (config: CardConfig, reward: string) => {
    if (await send<Counter | null>({ action: 'create', config, reward })) router.replace('/back-room');
  };

  if (ready && !authenticated)
    return (
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="text-4xl">Open your shop</h1>
        <p className="mt-4 text-lg text-ink-2">Log in and the card is two steps away.</p>
        <div className="mt-8 flex justify-center">
          <Button size="lg" onClick={login}>
            Log in
          </Button>
        </div>
      </main>
    );

  if (!ready || shop === undefined || shop)
    return (
      <main className="mx-auto w-full max-w-xl px-5 pt-10">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-10 h-32 w-full rounded-[var(--radius-panel)]" />
      </main>
    );

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-28 pt-10 sm:px-8 sm:pt-16">
      {error && (
        <div className="mb-8">
          <Alert>{error}</Alert>
        </div>
      )}
      {!name ? (
        <NameShop busy={busy} onSubmit={setName} />
      ) : (
        <BuildCard initial={blank(name)} busy={busy} onSubmit={create} />
      )}
    </main>
  );
}
