'use client';
import type { CSSProperties } from 'react';
import type { CardConfig } from '@/lib/contract';

/** Ink on light faces, paper on dark ones — the card has to read at the counter. */
export function onColor(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#17181c';
  const n = parseInt(m[1], 16);
  const srgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
  return L > 0.45 ? '#17181c' : '#ffffff';
}

type Size = 'sm' | 'md';

const SIZE: Record<Size, { pad: string; mark: string; name: string; body: string; dot: string }> = {
  sm: { pad: 'p-5', mark: 'size-9 text-lg', name: 'text-[1.35rem]', body: 'text-[0.8rem]', dot: 'size-2.5' },
  md: { pad: 'p-6 sm:p-7', mark: 'size-11 text-xl', name: 'text-[1.75rem]', body: 'text-sm', dot: 'size-3' },
};

/**
 * The shop's card as the customer holds it. One object, used everywhere:
 * live preview while designing, and at the counter with a real balance.
 */
export function LoyaltyCard({
  config,
  size = 'md',
  balance,
  reward,
  className = '',
}: {
  config: CardConfig;
  size?: Size;
  /** Stamps collected. Omitted while designing — nobody holds it yet. */
  balance?: number;
  /**
   * What a full card buys. Not stored on the config: it is an ordinary offer on the board, and the
   * caller passes the one priced at a full card so the face and the board can never disagree.
   */
  reward?: string;
  className?: string;
}) {
  const fg = onColor(config.color);
  const s = SIZE[size];
  const light = fg === '#17181c';
  const soft = light ? 'rgb(23 24 28 / 0.62)' : 'rgb(255 255 255 / 0.72)';
  const line = light ? 'rgb(23 24 28 / 0.18)' : 'rgb(255 255 255 / 0.26)';
  /* Unfilled stamps have to be countable across the counter, not just visible. */
  const empty = light ? 'rgb(23 24 28 / 0.3)' : 'rgb(255 255 255 / 0.42)';
  const wash = light ? 'rgb(255 255 255 / 0.5)' : 'rgb(255 255 255 / 0.14)';

  const goal = Math.max(1, config.goal);
  /* Past a dozen the stamps stop being countable at a glance, so the row shows what fits and the
     caption carries the true goal. */
  const shown = Math.min(goal, 12);
  const filled = Math.min(balance ?? 0, shown);

  return (
    <div
      className={`relative isolate flex aspect-[1.586] w-full flex-col justify-between overflow-hidden rounded-[18px] ${s.pad} ${className}`}
      style={
        {
          background: config.color,
          color: fg,
          boxShadow: `inset 0 1px 0 ${wash}, var(--shadow-lift)`,
        } as CSSProperties
      }
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`grid shrink-0 place-items-center rounded-[10px] ${s.mark}`}
          style={{ background: wash }}
          aria-hidden
        >
          {config.icon}
        </span>
        <h3 className={`min-w-0 break-words ${s.name}`} style={{ letterSpacing: '-0.03em' }}>
          {config.name}
        </h3>
      </div>

      <div>
        <p className={`${s.body} leading-snug`} style={{ color: soft }}>
          {reward ? `A full card: ${reward}` : `${goal} stamps fill the card`}
        </p>
        <div className="mt-3.5 h-px w-full" style={{ background: line }} />
        <div
          className="mt-3.5 flex flex-wrap items-center gap-2"
          role="img"
          aria-label={
            balance === undefined
              ? `${goal} stamps fill the card`
              : `${balance} of ${goal} stamps collected`
          }
        >
          {Array.from({ length: shown }, (_, i) => (
            <span
              key={i}
              className={`block shrink-0 rounded-full ${s.dot}`}
              style={i < filled ? { background: fg } : { boxShadow: `inset 0 0 0 1.5px ${empty}` }}
              aria-hidden
            />
          ))}
          <span className="label tnum ml-auto shrink-0" style={{ color: soft }}>
            {balance === undefined ? `${goal} stamps` : `${balance} / ${goal}`}
          </span>
        </div>
      </div>
    </div>
  );
}
