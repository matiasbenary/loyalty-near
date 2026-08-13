'use client';
import { useState } from 'react';
import type { Counter, Offer } from '@/lib/contract';
import { useShop } from '@/lib/shop';
import { Gate } from '@/components/gate';
import { Alert, Button, Label, Panel, PlusIcon } from '@/components/ui';

/**
 * The board: everything a customer can claim, the card's own reward included — it is the offer
 * priced at exactly one full card. A price in stamps means nothing on its own, so every cost here
 * is shown against a full card, including the one being typed.
 */
export default function OffersPage() {
  const { ready, authenticated, login, shop, setShop, error, busy, send } = useShop();
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('');

  const publish = async () => {
    const next = await send<Counter | null>({
      action: 'add_offer',
      title: title.trim(),
      cost: Number(cost),
      stock: stock === '' ? null : Number(stock),
    });
    if (next) {
      setShop(next);
      setTitle('');
      setCost('');
      setStock('');
    }
  };

  const take = async (offer: Offer) => {
    if (!confirm(`Take "${offer.title}" off the board? Anyone who already claimed one still gets it.`)) return;
    const next = await send<Counter | null>({ action: 'remove_offer', id: offer.id });
    if (next) setShop(next);
  };

  return (
    <Gate ready={ready} authenticated={authenticated} shop={shop} login={login}>
      {({ config, offers }) => {
        const goal = config.goal;
        return (
          <main className="mx-auto w-full max-w-2xl px-5 pb-28 pt-10 sm:pt-14">
            <h1 className="text-4xl">What they can claim</h1>

            {error && (
              <div className="mt-6">
                <Alert>{error}</Alert>
              </div>
            )}

            <p className="mt-4 max-w-[54ch] leading-relaxed text-ink-2">
              Everything on this board works the same way: your customer picks it on their phone,
              their stamps come off, and they show you a code. The one priced at {goal} stamps is
              what a full card buys.
            </p>

            <form
              className="mt-10 flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                publish();
              }}
            >
              <div>
                <Label htmlFor="offer-title">What they get</Label>
                <input
                  id="offer-title"
                  className="field"
                  value={title}
                  maxLength={60}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="A bag of beans to take home"
                  required
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="offer-cost">Costs</Label>
                  <input
                    id="offer-cost"
                    className="field tnum"
                    type="number"
                    min={1}
                    step={1}
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder={String(goal)}
                    required
                  />
                  {/* The whole reason this page is not just three inputs. */}
                  <p className="mt-2 text-[0.8125rem] text-ink-3">
                    {Number(cost) > 0 ? worth(Number(cost), goal) : `A full card is ${goal} stamps.`}
                  </p>
                </div>

                <div>
                  <Label htmlFor="offer-stock">How many</Label>
                  <input
                    id="offer-stock"
                    className="field tnum"
                    type="number"
                    min={1}
                    step={1}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="Unlimited"
                  />
                  <p className="mt-2 text-[0.8125rem] text-ink-3">
                    {stock === '' ? 'Leave it empty for as many as they want.' : 'Then it sells out.'}
                  </p>
                </div>
              </div>

              <div>
                <Button type="submit" size="lg" disabled={busy || !title.trim() || !Number(cost)}>
                  <PlusIcon />
                  {busy ? 'Putting it up…' : 'Put it on the board'}
                </Button>
              </div>
            </form>

            <section className="mt-14">
              <h2 className="text-2xl">On the board</h2>
              {offers.length === 0 ? (
                <Panel className="mt-6 px-6 py-8 text-center">
                  <p className="leading-relaxed text-ink-2">
                    Nothing yet — your customers have stamps and nothing to spend them on. Put
                    something up at {goal} stamps and a full card means something again.
                  </p>
                </Panel>
              ) : (
                <ul className="mt-6 flex flex-col gap-3">
                  {offers.map((offer) => (
                    <li key={offer.id} className="panel flex items-center gap-4 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg font-bold leading-tight tracking-[-0.025em]">
                          {offer.title}
                        </p>
                        <p className="tnum mt-1.5 text-sm text-ink-2">
                          {offer.cost} stamps · {worth(offer.cost, goal)} · {left(offer.stock)}
                        </p>
                      </div>
                      {/* Same treatment as closing the shop: destructive things read as text. */}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => take(offer)}
                        className="shrink-0 text-sm font-medium text-danger underline underline-offset-4 disabled:text-ink-3 disabled:no-underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </main>
        );
      }}
    </Gate>
  );
}

/** A cost only means something next to a full card. */
function worth(cost: number, goal: number) {
  const cards = cost / goal;
  if (cards === 1) return 'exactly one full card';
  if (cards < 1) return `${Math.round(cards * 100)}% of a full card`;
  return `${Number(cards.toFixed(1))} full cards`;
}

const left = (stock: number | null) =>
  stock === null ? 'unlimited' : stock === 0 ? 'sold out' : `${stock} left`;
