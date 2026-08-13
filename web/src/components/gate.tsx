'use client';
import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Counter } from '@/lib/contract';
import { Button, Skeleton } from '@/components/ui';

/**
 * The three answers that are not "here is your shop": still waiting, not logged in, no shop built
 * yet. Every merchant screen opens with the same three, so none of them writes them out — and the
 * screen itself is a function of a shop that is certainly there.
 */
export function Gate({
  ready,
  authenticated,
  shop,
  login,
  narrow,
  children,
}: {
  ready: boolean;
  authenticated: boolean;
  /** `undefined` still loading, `null` no shop — either way there is nothing to show yet. */
  shop: Counter | null | undefined;
  login: () => void;
  /** The counter screens are one column wide; the back room is not. */
  narrow?: boolean;
  children: (shop: Counter) => ReactNode;
}) {
  const router = useRouter();

  // A merchant with no shop has exactly one thing to do, so take them to it.
  useEffect(() => {
    if (ready && authenticated && shop === null) router.replace('/setup');
  }, [ready, authenticated, shop, router]);

  if (ready && !authenticated) return <LogIn onLogin={login} />;
  // A shop already in hand shows now, even if the auth check has not finished catching up.
  if (!shop) return <Waiting narrow={narrow} />;
  return <>{children(shop)}</>;
}

function LogIn({ onLogin }: { onLogin: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-4xl">Your shop</h1>
      <p className="mt-4 text-lg text-ink-2">Log in and the card, the counter and the queue are here.</p>
      <div className="mt-8 flex justify-center">
        <Button size="lg" onClick={onLogin}>
          Log in
        </Button>
      </div>
    </main>
  );
}

/** Shaped like what is coming: a heading, the card, and the first control under it. */
const Waiting = ({ narrow }: { narrow?: boolean }) => (
  <main className={`mx-auto w-full px-5 pt-10 ${narrow ? 'max-w-md' : 'max-w-4xl'}`}>
    <Skeleton className="h-10 w-56" />
    <Skeleton className="mt-8 aspect-[1.586] w-full max-w-sm rounded-[18px]" />
    <Skeleton className="mt-6 h-14 w-full max-w-sm" />
  </main>
);
