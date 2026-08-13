'use client';
import { useEffect, useState } from 'react';
import { getToken } from '@/components/auth';
import { shopApi } from '@/lib/shop';
import { Alert, Button, Panel, Skeleton } from '@/components/ui';

/**
 * The QR that puts a card in a customer's phone. Still rendered as a PNG by the server — but it is
 * fetched rather than pointed at, because a browser sends no `Authorization` header on an `<img
 * src>` and this endpoint derives the enrolment code from the merchant's own session. Pointing an
 * `<img>` straight at it can only ever 401. So: fetch with the token, show the bytes as a blob, and
 * hand the same blob to the download link.
 */
export function EnrollQR({ version }: { version: number }) {
  const [v, setV] = useState(version);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [png, setPng] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    let url = '';
    (async () => {
      try {
        const res = await fetch(`/api/qr?v=${v}`, {
          headers: { authorization: `Bearer ${await getToken()}` },
        });
        if (!res.ok) throw new Error((await res.text()) || res.statusText);
        setLink(res.headers.get('x-qr-url') ?? '');
        setPng((url = URL.createObjectURL(await res.blob())));
      } catch (e) {
        setError((e as Error).message);
      }
    })();
    // One object URL per version, released when it is replaced or the screen goes away.
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [v]);

  const rotate = async () => {
    if (!confirm('Print a new QR? The one on the counter stops working straight away.')) return;
    setBusy(true);
    setError('');
    try {
      await shopApi<{ code: string }>({ action: 'rotate_code' });
      setV(v + 1); // The contract bumps by exactly one, so there is nothing to re-read.
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-12">
      <h2 className="text-2xl">The QR for the counter</h2>
      <p className="mt-3 max-w-[52ch] leading-relaxed text-ink-2">
        Print it and put it by the till. A customer scans it and walks away with the card on their
        phone, first stamp already on it — no app, no sign-up.
      </p>

      <Panel className="mt-6 flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center">
        <div className="flex shrink-0 flex-col items-center gap-2">
          {png ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={png}
              alt="Enrolment QR code"
              width={176}
              height={176}
              className="size-44 rounded-[10px] border border-line"
            />
          ) : (
            <Skeleton className="size-44 rounded-[10px]" />
          )}
          {/* The same URL the camera reads — typeable if a phone will not scan. */}
          {link && <p className="max-w-44 break-all text-center text-xs leading-snug text-ink-3">{link}</p>}
        </div>
        <div className="flex flex-col gap-3">
          <a
            href={png || undefined}
            download="join-qr.png"
            aria-disabled={!png}
            className={`btn btn-secondary ${png ? '' : 'pointer-events-none opacity-55'}`}
          >
            Download the PNG
          </a>
          <Button variant="quiet" onClick={rotate} disabled={busy}>
            {busy ? 'Replacing…' : 'Replace this QR'}
          </Button>
          <p className="max-w-[28ch] text-sm text-ink-3">
            Replace it if the printed one leaks. Cards already handed out are unaffected.
          </p>
        </div>
      </Panel>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
    </section>
  );
}
