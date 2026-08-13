'use client';
import { useState } from 'react';
import type { CardConfig } from '@/lib/contract';
import { CheckIcon } from '@/components/ui';
import { LoyaltyCard, onColor } from '@/components/card';
import { TRADES } from '@/lib/trades';

/* A subset of the real palette and marks — enough to feel like a choice, not a swatch library. */
const PAINTS = [
  { name: 'Espresso', hex: '#4A2C1D' },
  { name: 'Brick', hex: '#C0392B' },
  { name: 'Amber', hex: '#E08A0B' },
  { name: 'Forest', hex: '#16604A' },
  { name: 'Teal', hex: '#0E6E72' },
  { name: 'Plum', hex: '#6B2D5B' },
];

const MARKS = ['☕', '🥐', '✂️', '🍺', '🍦', '🌸'];

/**
 * The shelf: every trade's card is its own object, and the visitor pulls one out and makes it theirs
 * before signing up for anything. The card is the real component the product ships, rendering a real
 * config — so what you play with here is literally what a shop gets.
 */
export function Shelf() {
  const [pick, setPick] = useState(0);
  /* Overrides, so choosing a trade resets the face but keeps nothing stale behind it. */
  const [paint, setPaint] = useState<string | null>(null);
  const [mark, setMark] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);

  const trade = TRADES[pick];
  const config: CardConfig = {
    ...trade.config,
    color: paint ?? trade.config.color,
    icon: mark ?? trade.config.icon,
  };

  const goal = config.goal;
  const full = balance >= goal;

  const choose = (i: number) => {
    setPick(i);
    setPaint(null);
    setMark(null);
    setBalance(0);
  };

  return (
    <div>
      {/* Pulled off the shelf, at the size a customer holds it. */}
      <div className="relative">
        <div key={`${pick}-${config.color}`} className="settle">
          <LoyaltyCard config={config} balance={balance} reward={trade.reward} />
        </div>
        <button
          type="button"
          onClick={() => setBalance((b) => (b >= goal ? 0 : b + 1))}
          aria-label={full ? 'The card is full. Start it over' : `Put a stamp on ${config.name}`}
          className="absolute inset-0 rounded-[18px]"
        />
      </div>

      {/* Visible and announced: the same line does both jobs. */}
      <p
        key={balance}
        role="status"
        className="tick mt-4 flex min-h-6 items-center gap-2 text-[0.95rem] text-ink-2"
      >
        {full ? (
          <span className="flex items-center gap-2 font-medium text-accent">
            <CheckIcon />
            {trade.reward} — tap the card to start it over
          </span>
        ) : balance === 0 ? (
          <>Tap the card, the way you would at the counter.</>
        ) : (
          /* The card already carries the count, so this says the thing the count does not. */
          <span>
            <span className="tnum font-medium text-ink">{goal - balance}</span> more to go
          </span>
        )}
      </p>

      {/* The shelf itself. Scrolls inside its own track rather than pushing the page sideways. */}
      <div className="mt-8">
        <p className="label">Pick a trade</p>
        {/* A rail that scrolls in its own track on a phone, a tidy shelf of two rows above it. */}
        <ul className="mt-3 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
          {TRADES.map((t, i) => {
            const on = i === pick;
            return (
              <li key={t.config.name} className="w-[4.5rem] shrink-0 snap-start sm:w-auto">
                <button
                  type="button"
                  onClick={() => choose(i)}
                  aria-pressed={on}
                  className="group block w-full text-left"
                >
                  <span
                    className="grid aspect-[1.586] w-full place-items-center rounded-[7px] text-lg transition-transform duration-150 group-hover:-translate-y-0.5"
                    style={{
                      background: t.config.color,
                      color: onColor(t.config.color),
                      boxShadow: on
                        ? '0 0 0 2px var(--color-ground), 0 0 0 4px var(--color-accent)'
                        : 'var(--shadow-raise)',
                    }}
                    aria-hidden
                  >
                    {t.config.icon}
                  </span>
                  <span
                    className={`label mt-2 block truncate ${on ? 'text-ink' : 'group-hover:text-ink-2'}`}
                  >
                    {t.trade}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Make it yours: the same two choices the real form opens with. Stacked, not columned — at
          44px a row of six swatches needs the full width or it wraps to a ragged orphan. */}
      <div className="mt-8 grid gap-6 border-t border-line pt-7">
        <div>
          <p className="label">Its colour</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PAINTS.map((p) => {
              const on = config.color.toLowerCase() === p.hex.toLowerCase();
              return (
                <button
                  key={p.hex}
                  type="button"
                  aria-label={p.name}
                  aria-pressed={on}
                  onClick={() => setPaint(p.hex)}
                  className="grid size-11 place-items-center rounded-[10px] transition-transform duration-150 hover:-translate-y-0.5"
                  style={{
                    background: p.hex,
                    color: onColor(p.hex),
                    boxShadow: on
                      ? '0 0 0 2px var(--color-ground), 0 0 0 4px var(--color-ink)'
                      : 'inset 0 0 0 1px rgb(23 24 28 / 0.12)',
                  }}
                >
                  {on && <CheckIcon />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="label">Its mark</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {MARKS.map((m) => (
              <button
                key={m}
                type="button"
                aria-label={`Use ${m}`}
                aria-pressed={config.icon === m}
                onClick={() => setMark(m)}
                className={`grid size-11 place-items-center rounded-[10px] border text-lg transition-colors ${
                  config.icon === m
                    ? 'border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent)]'
                    : 'border-line-strong bg-paper hover:border-ink-3'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
