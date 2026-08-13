'use client';
import { useCallback, useEffect, useState } from 'react';
import { getToken, useAuth } from '@/components/auth';
import type { Claim, Counter } from '@/lib/contract';

/** Every merchant call. The Privy token proves who is asking; the relay decides what that allows. */
export async function shopApi<T>(body?: object, query = ''): Promise<T> {
  const res = await fetch(`/api/relay${query}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await getToken()}` },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data;
}

/** The queue behind the counter: what customers have claimed and not picked up. Merchant-only. */
export const fetchClaims = () => shopApi<Claim[]>(undefined, '?claims=1');

/**
 * What every merchant screen needs: who is asking, the shop as it stands, and one way to write to
 * it. `shop` is `undefined` while it loads and `null` for a merchant with no shop yet.
 */
/**
 * ponytail: the last shop we saw, so moving between merchant screens paints at once and refetches
 * behind it. Only the plain shop is kept — a screen asking about one customer always fetches fresh.
 * Lives as long as the tab; a logout reloads the page and takes it with it.
 */
let cached: Counter | null | undefined;

export function useShop(customer = '') {
  const { ready, authenticated, login } = useAuth();
  const [shop, setShopState] = useState<Counter | null | undefined>(customer ? undefined : cached);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setShop = useCallback(
    (next: Counter | null | undefined) => {
      if (!customer) cached = next;
      setShopState(next);
    },
    [customer],
  );

  const reload = useCallback(async () => {
    try {
      const q = customer ? `?customer=${encodeURIComponent(customer)}` : '';
      setShop(await shopApi<Counter | null>(undefined, q));
    } catch (e) {
      setError((e as Error).message);
      setShop(null);
    }
  }, [customer, setShop]);

  useEffect(() => {
    if (!ready) return;
    if (!authenticated) return setShop(null);
    reload();
  }, [ready, authenticated, reload, setShop]);

  /** Resolves to undefined when it failed — by then the message is already on screen. */
  const send = useCallback(async <T>(body: object): Promise<T | undefined> => {
    setBusy(true);
    setError('');
    try {
      return await shopApi<T>(body);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  return { ready, authenticated, login, shop, setShop, error, setError, busy, reload, send };
}
