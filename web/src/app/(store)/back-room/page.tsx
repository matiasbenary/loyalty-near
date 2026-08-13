'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CardConfig, Counter } from '@/lib/contract';
import { useShop } from '@/lib/shop';
import { Gate } from '@/components/gate';
import { BuildCard } from '@/components/build-card';
import { EnrollQR } from '@/components/enroll-qr';
import { Alert, ArrowIcon, Button, Panel } from '@/components/ui';
import { LoyaltyCard } from '@/components/card';

/** The back room: the card as it stands, who holds one, and the two things only the owner can do. */
export default function DashboardPage() {
  const { ready, authenticated, login, shop, setShop, error, send } = useShop();
  const [editing, setEditing] = useState(false);
  const router = useRouter();

  const save = async (config: CardConfig) => {
    setEditing(false);
    const next = await send<Counter | null>({ action: 'config', config });
    if (next) setShop(next);
  };

  const close = async () => {
    /* ponytail: native confirm. A type-the-name dialog only if shops start doing this by mistake. */
    if (!confirm('Close the shop? Every card and balance goes with it, and it cannot be undone.')) return;
    if ((await send<Counter | null>({ action: 'close' })) === null) router.replace('/setup');
  };

  return (
    <Gate ready={ready} authenticated={authenticated} shop={shop} login={login}>
      {(open) => (
        <main className="mx-auto w-full max-w-6xl px-5 pb-28 pt-10 sm:px-8 sm:pt-16">
          {error && (
            <div className="mb-8">
              <Alert>{error}</Alert>
            </div>
          )}
          {editing ? (
            <BuildCard initial={open.config} onCancel={() => setEditing(false)} onSubmit={save} />
          ) : (
            <BackRoom shop={open} onEdit={() => setEditing(true)} onClose={close} />
          )}
        </main>
      )}
    </Gate>
  );
}

function BackRoom({ shop, onEdit, onClose }: { shop: Counter; onEdit: () => void; onClose: () => void }) {
  const { config } = shop;
  const outstanding = shop.customers.reduce((sum, [, balance]) => sum + balance, 0);
  /* What a full card buys: the offer priced at exactly one card. */
  const reward = shop.offers.find((o) => o.cost === config.goal);

  return (
    <div className="mx-auto grid max-w-4xl gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-14">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <h1 className="text-4xl">{config.name}</h1>
        <p className="mt-3 text-ink-2">Open for business.</p>
        <div className="mt-8">
          <LoyaltyCard config={config} reward={reward?.title} className="settle" />
        </div>
      </div>

      <section>
        <h2 className="text-2xl">How the card works</h2>
        <Panel className="mt-6 divide-y divide-line">
          <p className="px-6 py-5 text-[1.0625rem] leading-relaxed">
            One stamp a visit. {config.goal} stamps fill the card.
          </p>
          <p className="px-6 py-5 text-[1.0625rem] leading-relaxed">
            <span className="label mr-3 align-middle">A full card buys</span>
            {reward?.title ?? 'nothing yet — put something on the board at ' + config.goal + ' stamps'}
          </p>
          <p className="px-6 py-5 text-[1.0625rem] leading-relaxed">
            <span className="label mr-3 align-middle">On the board</span>
            <Link href="/board" className="font-medium text-accent underline underline-offset-4">
              {shop.offers.length} {shop.offers.length === 1 ? 'thing' : 'things'} they can claim
            </Link>
          </p>
        </Panel>

        <dl className="mt-8 grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line">
          <Figure label="Cards out" value={shop.customers.length} />
          <Figure label="Stamps held" value={outstanding} />
          <Figure label="To hand over" value={shop.pending_claims} href="/hand-over" />
        </dl>

        <EnrollQR version={shop.enroll_version} />

        <p className="mt-12 max-w-[52ch] leading-relaxed text-ink-2">
          Nothing left to set up. Open the counter on the till and start stamping.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/stamp" className="btn btn-primary btn-lg">
            Go to the counter
            <ArrowIcon />
          </Link>
          <Button variant="secondary" size="lg" onClick={onEdit}>
            Change the card
          </Button>
        </div>

        <div className="mt-14 border-t border-line pt-6">
          <button type="button" onClick={onClose} className="text-sm font-medium text-danger underline underline-offset-4">
            Close the shop and delete the card
          </button>
          <p className="mt-2 max-w-[46ch] text-sm text-ink-3">
            Every customer&apos;s stamps go with it. There is no undo.
          </p>
        </div>
      </section>
    </div>
  );
}

/** One number, and where to act on it if there is anywhere to go. */
function Figure({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <dd className="tnum font-display text-3xl font-bold tracking-[-0.03em]">{value}</dd>
      <dt className="label mt-1.5">{label}</dt>
    </>
  );
  return href && value > 0 ? (
    <Link href={href} className="block bg-paper px-5 py-4 hover:bg-sunk">
      {body}
    </Link>
  ) : (
    <div className="bg-paper px-5 py-4">{body}</div>
  );
}
