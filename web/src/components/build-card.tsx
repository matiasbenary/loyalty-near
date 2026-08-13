'use client';
import { useState } from 'react';
import type { CardConfig } from '@/lib/contract';
import { ArrowIcon, Button, CheckIcon, Label, MinusIcon, Panel, PlusIcon } from '@/components/ui';
import { LoyaltyCard, onColor } from '@/components/card';

/* A short, opinionated set. The merchant can still mix their own. */
const PAINTS = [
  { name: 'Ink', hex: '#17181C' },
  { name: 'Espresso', hex: '#4A2C1D' },
  { name: 'Brick', hex: '#C0392B' },
  { name: 'Amber', hex: '#E08A0B' },
  { name: 'Olive', hex: '#5A6B32' },
  { name: 'Forest', hex: '#16604A' },
  { name: 'Teal', hex: '#0E6E72' },
  { name: 'Indigo', hex: '#3A31D8' },
  { name: 'Plum', hex: '#6B2D5B' },
  { name: 'Sand', hex: '#E8DCC4' },
];

const ICONS = ['☕', '🥐', '🍕', '🌮', '🍺', '✂️', '💈', '📚', '🌸', '🍦', '🐕', '🧺'];

/** What a brand new card starts as, before the merchant touches anything. */
export const blank = (name: string): CardConfig => ({
  name,
  color: '#4A2C1D',
  icon: '☕',
  goal: 10,
});

/** The first thing on the board, offered before the merchant has typed anything. */
export const BLANK_REWARD = 'Your tenth coffee is on us';

/* --- Step 1: name the shop ------------------------------------------------ */

export function NameShop({ onSubmit, busy }: { onSubmit: (name: string) => void; busy: boolean }) {
  const [name, setName] = useState('');

  return (
    <form
      className="mx-auto max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim());
      }}
    >
      <Step n={1} of={2} />
      <h1 className="mt-4 text-4xl sm:text-5xl">What&apos;s the shop called?</h1>
      <p className="mt-4 text-lg text-ink-2">Write it the way it appears over your door.</p>

      <Panel className="mt-10 px-6 py-8 sm:px-8 sm:py-10">
        <label htmlFor="shop-name" className="sr-only">
          Shop name
        </label>
        <input
          id="shop-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nino Coffee"
          autoFocus
          required
          maxLength={40}
          className="font-display w-full border-0 bg-transparent text-center text-3xl font-bold tracking-[-0.03em] outline-none placeholder:text-ink-3/50 sm:text-4xl"
        />
      </Panel>

      <div className="mt-8 flex justify-center">
        <Button type="submit" size="lg" disabled={!name.trim() || busy}>
          {busy ? 'Setting up…' : 'Continue'}
          {!busy && <ArrowIcon />}
        </Button>
      </div>
    </form>
  );
}

/* --- Step 2: build the card ----------------------------------------------- */

export function BuildCard({
  initial,
  onSubmit,
  onCancel,
  busy,
}: {
  initial: CardConfig;
  /** `reward` is only asked for on a new card: after that it is an offer like any other. */
  onSubmit: (c: CardConfig, reward: string) => void;
  /** Present only when an existing card is being edited. */
  onCancel?: () => void;
  busy?: boolean;
}) {
  const editing = !!onCancel;
  const [name, setName] = useState(initial.name);
  const [color, setColor] = useState(initial.color);
  const [icon, setIcon] = useState(initial.icon);
  const [goal, setGoal] = useState(initial.goal);
  const [reward, setReward] = useState(BLANK_REWARD);

  const config: CardConfig = { name, color, icon, goal };

  return (
    <form
      className="grid gap-12 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-16"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(config, reward.trim());
      }}
    >
      {/* The card is never off screen while it is being made. */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        {onCancel ? <p className="label">Editing</p> : <Step n={2} of={2} />}
        <h1 className="mt-4 text-4xl">{onCancel ? 'Change the card' : 'Build the card'}</h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-2">
          This is what your customer sees on their phone. It changes as you work.
          {onCancel && ' Balances already collected stay as they are.'}
        </p>
        <div className="mt-8">
          <LoyaltyCard config={config} reward={editing ? undefined : reward.trim() || undefined} />
        </div>
      </div>

      <div className="flex flex-col gap-12">
        <Section title="The face">
          <div>
            <Label htmlFor="card-name">Name on the card</Label>
            <input
              id="card-name"
              className="field"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <Label>Icon</Label>
            <IconPicker value={icon} onChange={setIcon} />
          </div>

          <div>
            <Label>Colour</Label>
            <ColorPicker value={color} onChange={setColor} />
          </div>

        </Section>

        <Section title="How it adds up">
          <Stepper
            label="Stamps to fill the card"
            hint="One stamp a visit."
            value={goal}
            min={1}
            max={20}
            onChange={setGoal}
          />

          {editing ? (
            <p className="max-w-[46ch] text-[0.9375rem] leading-relaxed text-ink-2">
              What a full card buys is on your board, priced at {goal} stamps — change it there,
              along with everything else your customers can claim.
            </p>
          ) : (
            <div>
              <Label htmlFor="reward">What a full card buys</Label>
              <input
                id="reward"
                className="field"
                value={reward}
                maxLength={60}
                onChange={(e) => setReward(e.target.value)}
                placeholder="Your tenth coffee is on us"
                required
              />
              <p className="mt-2 text-[0.8125rem] text-ink-3">
                It goes on your board at {goal} stamps. You can add more things to it later.
              </p>
            </div>
          )}
        </Section>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? 'Saving…' : onCancel ? 'Save the changes' : 'Create the card'}
              {!busy && <CheckIcon />}
            </Button>
            {onCancel && (
              <Button type="button" variant="quiet" size="lg" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
          <p className="mt-3 text-sm text-ink-3">You can change any of this later.</p>
        </div>
      </div>
    </form>
  );
}

/* --- Small parts ---------------------------------------------------------- */

function Step({ n, of }: { n: number; of: number }) {
  return (
    <p className="label tnum">
      Step {n} of {of}
    </p>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-6">
      <legend className="mb-5 w-full border-b border-line pb-3 font-display text-xl font-bold tracking-[-0.025em]">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PAINTS.map((p) => {
        const on = value.toLowerCase() === p.hex.toLowerCase();
        return (
          <button
            key={p.hex}
            type="button"
            title={p.name}
            aria-label={p.name}
            aria-pressed={on}
            onClick={() => onChange(p.hex)}
            className="grid size-10 place-items-center rounded-[10px] transition-transform duration-150 hover:-translate-y-0.5"
            style={{
              background: p.hex,
              color: onColor(p.hex),
              boxShadow: on
                ? '0 0 0 2px var(--color-paper), 0 0 0 4px var(--color-ink)'
                : 'inset 0 0 0 1px rgb(23 24 28 / 0.12)',
            }}
          >
            {on && <CheckIcon />}
          </button>
        );
      })}
      <label
        className="relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-[10px] border border-dashed border-line-strong text-ink-2"
        title="Mix your own"
      >
        <span className="sr-only">Custom colour</span>
        <PlusIcon />
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {ICONS.map((i) => (
        <button
          key={i}
          type="button"
          aria-label={`Use ${i}`}
          aria-pressed={value === i}
          onClick={() => onChange(i)}
          className={`grid size-10 place-items-center rounded-[10px] border text-lg transition-colors ${
            value === i
              ? 'border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent)]'
              : 'border-line-strong bg-paper hover:border-ink-3'
          }`}
        >
          {i}
        </button>
      ))}
      <input
        aria-label="Or type your own icon"
        title="Or type your own"
        className="field size-10 min-h-0 w-10 p-0 text-center text-lg"
        value={value}
        maxLength={2}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min, n));
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-stretch gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange(clamp(value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="w-11 px-0"
        >
          <MinusIcon />
        </Button>
        <input
          id={id}
          type="number"
          className="field tnum text-center text-lg"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(clamp(e.target.valueAsNumber || min))}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange(clamp(value + 1))}
          disabled={max !== undefined && value >= max}
          aria-label={`Increase ${label}`}
          className="w-11 px-0"
        >
          <PlusIcon />
        </Button>
      </div>
      {hint && <p className="mt-2 text-[0.8125rem] text-ink-3">{hint}</p>}
    </div>
  );
}
