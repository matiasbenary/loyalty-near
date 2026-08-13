import Link from 'next/link';
import type { ReactNode } from 'react';

// Nothing in here may reach for a login: importing `useAuth` would pull Privy into the customer's
// bundle through this very file. Whatever needs it comes in as children, from the merchant's layout.

/** The bar. What sits on its right depends on which side of the counter you are on. */
export const Navigation = ({ home = '/', children }: { home?: string; children?: ReactNode }) => (
  <header className="sticky top-0 z-40 border-b border-line bg-ground/85 backdrop-blur-md">
    <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2.5 sm:px-8 sm:py-0">
      <Link href={home} className="flex items-center gap-2.5 rounded-md">
        <Mark />
        <span className="font-display text-[1.0625rem] font-bold tracking-[-0.03em]">Loyalty</span>
      </Link>
      {children}
    </div>
  </header>
);

/** A stamp pressed into the corner of a card. */
const Mark = () => (
  <span
    className="grid size-7 place-items-center rounded-lg bg-ink text-paper"
    aria-hidden
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  </span>
);
