'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Providers, getToken, useAuth } from '@/components/auth';
import { keepCard, myShops } from '@/lib/customer';
import { Alert, ArrowIcon, Button, Skeleton } from '@/components/ui';
import { Shell } from '@/components/arrival';

/**
 * The only customer screen with a login on it, and the only reason to have one: a card that lives
 * in a browser dies with the phone. Logging in moves it onto an account the email owns, and from
 * then on any phone that logs in gets the same card back.
 *
 * Privy is mounted here and nowhere else on this side, so the counter screens stay login-free.
 */
export default function KeepPage() {
  return (
    <Providers>
      <Keep />
    </Providers>
  );
}

function Keep() {
  const { ready, authenticated, login, user } = useAuth();
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  // Logging in is the whole instruction: the move follows on its own.
  useEffect(() => {
    if (!ready || !authenticated || moving || done) return;
    setMoving(true);
    setError('');
    getToken()
      .then((token) => keepCard(token!))
      .then(() => setDone(true))
      .catch((e: Error) => setError(e.message))
      .finally(() => setMoving(false));
  }, [ready, authenticated, moving, done]);

  if (!ready)
    return (
      <Shell>
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-6 h-6 w-full" />
      </Shell>
    );

  if (done)
    return (
      <Shell>
        <h1 className="text-4xl">Kept</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">
          Your card belongs to {user?.email?.address ?? 'your login'} now. Lose this phone and it is
          one log-in away — on the new one, log in here and scan the shop&apos;s QR to put it back on
          the list.
        </p>
        <div className="mt-8">
          <Button size="lg" onClick={() => (window.location.href = '/card')}>
            Back to my card
            <ArrowIcon />
          </Button>
        </div>
      </Shell>
    );

  return (
    <Shell>
      <h1 className="text-4xl">Keep your card</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-2">
        Right now {myShops().length > 1 ? 'your cards live' : 'your card lives'} on this phone and
        nowhere else — lose it and the stamps go with it. Log in with your email and they move onto
        an account only you can open.
      </p>
      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Button size="lg" disabled={moving} onClick={login}>
          {moving ? 'Moving your stamps…' : 'Log in and keep it'}
        </Button>
        <Link href="/card" className="text-ink-2 underline underline-offset-4">
          Not now
        </Link>
      </div>
    </Shell>
  );
}
