'use client';
import type { ComponentProps, ReactNode } from 'react';

/* Countertop primitives. Paper panels, hairline rules, one weight of icon. */

export function Panel({ children, className = '', ...rest }: ComponentProps<'div'>) {
  return (
    <div className={`panel ${className}`} {...rest}>
      {children}
    </div>
  );
}

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'md' | 'lg';
};

export function Button({ variant = 'primary', size = 'md', className = '', ...rest }: ButtonProps) {
  return (
    <button
      className={`btn btn-${variant} ${size === 'lg' ? 'btn-lg' : ''} ${className}`}
      {...rest}
    />
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="label mb-2 block">
      {children}
    </label>
  );
}

/** Inline problem report: names what failed and what to do about it. */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-[var(--radius-panel)] border border-danger/25 bg-danger-soft px-4 py-3.5 text-[0.95rem] leading-snug text-danger"
    >
      <span className="mt-0.5 shrink-0">
        <AlertIcon />
      </span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/** A grey shape where something is about to land, so the page does not jump when it does. */
export const Skeleton = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-[var(--radius-control)] bg-sunk ${className}`} aria-hidden />
);

/* --- Icons: one 1.75px stroke, 24px box ---------------------------------- */

const icon = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

export const PlusIcon = () => (
  <svg {...icon}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...icon}>
    <path d="M4.5 12.5l5 5L19.5 7" />
  </svg>
);

export const MinusIcon = () => (
  <svg {...icon}>
    <path d="M5 12h14" />
  </svg>
);

export const ArrowIcon = () => (
  <svg {...icon}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

export const GiftIcon = () => (
  <svg {...icon}>
    <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10.5 3 8.5 3.5 7.5 7 12 7zM12 7s1.5-4 3.5-3.5S16.5 7 12 7z" />
  </svg>
);

const AlertIcon = () => (
  <svg {...icon}>
    <path d="M12 8v5M12 16.5v.01M12 3.5l9 16H3z" />
  </svg>
);
