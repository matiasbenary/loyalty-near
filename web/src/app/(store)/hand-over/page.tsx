'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Claim } from '@/lib/contract';
import { fetchClaims, useShop } from '@/lib/shop';
import { Gate } from '@/components/gate';
import { Alert, Button, CheckIcon, Skeleton } from '@/components/ui';

/**
 * The one place anything is handed over. The customer spends their stamps on their own phone and
 * whatever they picked turns up here to be accepted — they carry no code and show nothing, so this
 * screen is the queue and nothing else.
 */
export default function ClaimsPage() {
  const { ready, authenticated, login, shop, error, setError, busy, send } = useShop();
  const [claims, setClaims] = useState<Claim[] | undefined>();

  const load = useCallback(() => {
    fetchClaims()
      .then(setClaims)
      .catch((e) => setError((e as Error).message));
  }, [setError]);

  // A customer picks their coffee on their phone and it has to turn up here on its own — nobody
  // behind a counter is going to pull to refresh while someone waits.
  // ponytail: polling. An indexer or a websocket if a shop ever leaves this screen open all day.
  useEffect(() => {
    if (!(ready && authenticated)) return;
    load();
    const every = setInterval(load, 4000);
    return () => clearInterval(every);
  }, [ready, authenticated, load]);

  const handOver = async (id: number) => {
    if (!(await send({ action: 'fulfil_claim', id }))) return;
    load();
  };

  const queue = claims?.filter((c) => !c.fulfilled).sort((a, b) => a.id - b.id);

  return (
    <Gate ready={ready} authenticated={authenticated} shop={shop} login={login} narrow>
      {() => (
        <main className="mx-auto w-full max-w-md px-5 pb-28 pt-8">
          <h1 className="text-[1.75rem]">Hand it over</h1>

          {error && (
            <div className="mt-5">
              <Alert>{error}</Alert>
            </div>
          )}

          <section className="mt-8">
            {!queue ? (
              <div className="flex flex-col gap-3">
                <Skeleton className="h-20 w-full rounded-[var(--radius-panel)]" />
                <Skeleton className="h-20 w-full rounded-[var(--radius-panel)]" />
              </div>
            ) : queue.length === 0 ? (
              <p className="leading-relaxed text-ink-2">
                Nothing waiting. Whatever your customers claim with their stamps turns up here on its
                own — keep this screen open.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {queue.map((c) => (
                  <li key={c.id} className="panel flex items-center gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-bold leading-tight tracking-[-0.025em]">
                        {c.title}
                      </p>
                      <p className="tnum mt-1.5 truncate text-sm text-ink-2">
                        No. {c.id} · {c.customer}
                      </p>
                    </div>
                    <Button variant="secondary" disabled={busy} onClick={() => handOver(c.id)}>
                      <CheckIcon />
                      Done
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      )}
    </Gate>
  );
}
