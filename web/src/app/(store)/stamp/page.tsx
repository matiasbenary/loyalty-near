'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useShop } from '@/lib/shop';
import { Gate } from '@/components/gate';
import { Alert, Button, CheckIcon, GiftIcon, Label, Panel, PlusIcon } from '@/components/ui';
import { LoyaltyCard } from '@/components/card';
import { collectUrl } from '@/lib/qr-links';
import { readCard } from '@/lib/scan';

/** The counter: one hand, seconds per customer, no thinking. */
export default function AwardPage() {
  const [customer, setCustomer] = useState('');

  // Arriving off a scanned card QR, which is a link to this page.
  useEffect(() => {
    const card = new URLSearchParams(window.location.search).get('card');
    if (card) setCustomer(card);
  }, []);

  const { ready, authenticated, login, shop, error, busy, reload, send } = useShop(customer);

  const earn = async () => {
    if (await send({ action: 'earn', customer })) reload();
  };

  /** The till code on screen, and the `last_sale` it has to beat for us to know it was scanned. */
  const [sale, setSale] = useState<{ shop: string; token: string; was: number }>();
  const collected = !!sale && !!shop && shop.last_sale > sale.was;

  /** One stamp per sale: the whole job at the counter, and nothing to type. */
  const show = async () => {
    if (!shop) return;
    const made = await send<{ shop: string; token: string }>({ action: 'sale', amount: 1 });
    if (made) setSale({ ...made, was: shop.last_sale });
  };

  // Only while a code is waiting to be scanned. The merchant is holding the phone out — they should
  // not have to look for a refresh button to find out whether it worked.
  const watching = !!sale && !collected;
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useEffect(() => {
    if (!watching) return;
    const every = setInterval(() => reloadRef.current(), 2500);
    return () => clearInterval(every);
  }, [watching]);

  const nextCustomer = useCallback(() => setSale(undefined), []);

  return (
    <Gate ready={ready} authenticated={authenticated} shop={shop} login={login} narrow>
      {({ config, card, customers }) => {
        return (
          <main className="mx-auto w-full max-w-md px-5 pb-28 pt-8">
            <h1 className="text-[1.75rem]">{config.name}</h1>

            {error && (
              <div className="mt-5">
                <Alert>{error}</Alert>
              </div>
            )}

            {/* The whole sale, on screen, for them to scan. Nothing to type on either side. */}
            {!customer && (
              <section className="mt-6">
                {sale ? (
                  <Panel className={`p-6 text-center ${collected ? 'settle border-accent/30 bg-accent-soft' : ''}`}>
                    {collected ? (
                      <>
                        <p className="flex items-center justify-center gap-2 font-medium text-accent">
                          <CheckIcon />
                          On their card
                        </p>
                        <p className="tnum mt-2 font-display text-3xl font-bold tracking-[-0.025em]">
                          1 stamp
                        </p>
                        <div className="mt-6">
                          <Button size="lg" className="w-full" onClick={nextCustomer}>
                            Serve the next customer
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="label">Have them scan this</p>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/qr?sale=${encodeURIComponent(sale.token)}&shop=${sale.shop}`}
                          alt="Code for this sale"
                          width={220}
                          height={220}
                          className="mx-auto mt-4 size-56 rounded-[10px]"
                        />
                        {/* The same URL the camera reads — typeable if a phone will not scan. */}
                        <p className="mx-auto mt-2 max-w-[34ch] break-all text-xs leading-snug text-ink-3">
                          {collectUrl(location.origin, sale.shop, sale.token)}
                        </p>
                        <p className="mt-4 text-[0.95rem] leading-snug text-ink-2" role="status">
                          Waiting for them… good for one customer, then it dies.
                        </p>
                        <button
                          type="button"
                          onClick={nextCustomer}
                          className="mt-4 text-sm font-medium text-ink-2 underline underline-offset-4"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </Panel>
                ) : (
                  <Button size="lg" className="w-full" disabled={busy} onClick={show}>
                    <PlusIcon />
                    Show the code
                  </Button>
                )}
              </section>
            )}

            {/* The other way round, for a till with a scanner: read their card instead. */}
            <details className="mt-8" open={!!customer}>
              <summary className="cursor-pointer text-sm font-medium text-ink-2">
                Or scan their card instead
              </summary>
              <div className="mt-4">
                <Label htmlFor="customer">Customer card</Label>
                <input
                  id="customer"
                  className="field min-h-14 text-lg"
                  value={customer}
                  onChange={(e) => setCustomer(readCard(e.target.value))}
                  placeholder="Scan, or type their code"
                  inputMode="text"
                  autoComplete="off"
                />
              </div>
            </details>

            {/* Reading their card is the other way round, so it takes over the screen while it lasts. */}
            {customer && (
              <>
                <div key={card?.balance ?? 0} className="tick mt-6">
                  <LoyaltyCard config={config} balance={card?.balance ?? 0} />
                </div>

                {/* Handing anything over is one screen, and it is not this one. */}
                {card?.can_redeem && (
                  <Link
                    href="/hand-over"
                    className="mt-4 flex items-center gap-2 font-medium text-accent underline underline-offset-4"
                  >
                    <GiftIcon />
                    A full card — they claim it on their phone
                  </Link>
                )}

                <div className="mt-6">
                  <Button size="lg" className="w-full" disabled={busy} onClick={earn}>
                    <PlusIcon />
                    One stamp
                  </Button>
                </div>
              </>
            )}

            {customers.length > 0 && (
              <section className="mt-12">
                <h2 className="text-lg">Cards in circulation</h2>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {customers.map(([who, balance]) => (
                    <li key={who}>
                      <button
                        type="button"
                        onClick={() => setCustomer(who)}
                        aria-current={who === customer}
                        className="flex w-full items-center gap-3 px-1 py-3.5 text-left hover:bg-sunk aria-[current=true]:font-semibold"
                      >
                        <span className="truncate">{who}</span>
                        <span className="tnum ml-auto shrink-0 text-ink-2">{balance}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </main>
        );
      }}
    </Gate>
  );
}
