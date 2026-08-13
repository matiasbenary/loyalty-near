import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowIcon, GiftIcon } from '@/components/ui';
import { Shelf } from '@/components/shelf';

/*
THESIS: Every shop's card is its own object, and the visitor finds their trade on a
shelf of them and makes one theirs before signing up for anything. Refuses the SaaS
hero over three feature cards, and the browser-framed product screenshot.
OWN-WORLD: Countertop, inherited unchanged — #F5F5F2 ground, paper panels, hairline
rules, Bricolage Grotesque over Archivo, indigo only on what can be acted on, and the
shop's own colour as the single saturated field, carried by the card.
STORY: There is a card here for a shop like mine; I just made one mine in four taps;
setup is two minutes and my customers install nothing.
FIRST VIEWPORT: Left, the headline over one dark action; right, the picked trade's card
at full scale, tappable, over the shelf of the other trades and its two choices.
FORM: The shelf of shops — candidate 7 of 7 on the ordered list; seed key 849d163a.
Brick-instruction grammar borrowed for the numbered steps, its palette declined.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish
review, the verdict, and DESIGN.md
*/

/** Only the shop side and the customer side, because the product only has two sides. */
const TRACKS: { side: string; note: string; steps: [string, string][] }[] = [
  {
    side: 'Behind the counter',
    note: 'Once, on a laptop.',
    steps: [
      ['Name the shop, build the card', 'Colour, mark, and how it adds up. The card changes as you type.'],
      ['Print the QR', 'It comes out as a PNG. Tape it up by the till.'],
      ['Stamp them as they come in', 'One tap per customer on your phone. That is the whole job.'],
    ],
  },
  {
    side: 'On their phone',
    note: 'Every visit, in seconds.',
    steps: [
      ['They scan the QR', 'No app to download, no account, no password to invent.'],
      ['The card arrives with the first one already on it', 'Their card is on screen before they have put the phone away.'],
      ['They show it, you tap', 'It lives on their phone. Nothing to carry, nothing to lose in a wallet.'],
    ],
  },
];

/** Answerable without inventing anything the product cannot do. */
const FAQ: [string, ReactNode][] = [
  [
    'Do my customers need to install anything?',
    'No. They scan the QR with the camera they already have and the card opens in their browser. There is no app, no account, and no password.',
  ],
  [
    'What does it cost them?',
    'Nothing, ever. They are never asked to pay or hand over a card number, and the card works without an account. Leaving an email is optional, and only to keep the card if the phone goes.',
  ],
  [
    'What does it cost me?',
    'No monthly fee and nothing per customer. You also do not need a card printer, a terminal, or a loyalty tablet by the till.',
  ],
  [
    'Can I change the card after I have started?',
    'Yes — the colour, the mark, how many stamps fill a card, and everything on the board. Stamps your customers have already collected stay exactly as they are.',
  ],
  [
    'What if a customer changes phone?',
    'The card lives on the phone that scanned it, so by default a new phone starts a fresh card. Their card screen offers one way out: log in with an email and the stamps move onto that login, so on the new phone they log in, scan your QR, and the card comes back with everything on it.',
  ],
  [
    'Can stamps be moved between shops?',
    'No. Stamps are only good in the shop that gave them out — there is nothing to transfer, trade, or cash in anywhere else.',
  ],
];

export default function Landing() {
  return (
    <main>
      {/* --- The shelf, and one thing to do about it -------------------------------------- */}
      {/* The single column is explicitly minmax(0,1fr): left to size itself, the track would take
          the trade rail's max-content width and drag the whole page sideways with it. */}
      <section className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-14 px-5 pb-20 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-16 lg:pb-28">
        <div className="lg:pt-4">
          <h1 className="text-[2.5rem] leading-[1.02] sm:text-[3.5rem] lg:text-[3.75rem]">
            A loyalty card for your shop, working by tonight
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-ink-2">
            Pick your trade, make the card yours, print the QR. Your customers scan it and the card
            is on their phone with the first stamp already on it — nothing to install, nothing to
            sign up for, on either side of the counter.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/back-room" className="btn btn-primary btn-lg">
              Open your shop
              <ArrowIcon />
            </Link>
            <p className="text-sm text-ink-2">About two minutes</p>
          </div>

          <p className="mt-10 border-t border-line pt-6 text-[0.95rem] leading-relaxed text-ink-2">
            This is the same card your customers would hold. Tap it, pick a trade, make it yours.
          </p>
        </div>

        <div className="w-full lg:max-w-[28rem] lg:justify-self-end">
          <Shelf />
          <p className="label mt-7">Example shops — not real businesses</p>
        </div>
      </section>

      {/* --- Two sides, three steps each -------------------------------------------------- */}
      <Section
        title="Two sides, three steps"
        lead="Yours takes one sitting. Theirs takes one scan."
      >
        <div className="grid gap-12 sm:grid-cols-2 sm:gap-10 lg:gap-16">
          {TRACKS.map(({ side, note, steps }) => (
            <div key={side}>
              <h3 className="text-xl">{side}</h3>
              <p className="mt-1.5 text-[0.95rem] text-ink-2">{note}</p>
              <ol className="mt-7 space-y-8">
                {steps.map(([head, body], i) => (
                  /* The guide line belongs to the step it leaves, so it stops at the last
                     numeral instead of dangling into the space under it. */
                  <li
                    key={head}
                    className="relative pl-[3.75rem] [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:-bottom-8 [&:not(:last-child)]:before:left-[1.1875rem] [&:not(:last-child)]:before:top-11 [&:not(:last-child)]:before:border-l [&:not(:last-child)]:before:border-dashed [&:not(:last-child)]:before:border-line-strong"
                  >
                    <span
                      className="panel tnum absolute left-0 top-0 grid size-10 place-items-center font-display text-lg font-bold"
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <h4 className="font-display text-[1.0625rem] font-bold leading-snug tracking-[-0.02em]">
                      {head}
                    </h4>
                    <p className="mt-2 max-w-[46ch] leading-relaxed text-ink-2">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </Section>

      {/* --- One board, one way to claim ------------------------------------------------- */}
      <Section
        title="One board, one way to claim"
        lead="Everything your customers can get is on one board, priced in stamps — the free coffee a full card buys included."
      >
        <p className="label -mt-8 mb-10">Example board — not a real shop&apos;s</p>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="label">What you put up</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {[
                ['Your tenth coffee is on us', 10, 'a full card'],
                ['Any pastry with a morning coffee', 6, ''],
                ['A bag of beans to take home', 25, ''],
              ].map(([title, cost, note]) => (
                <li key={String(title)} className="flex items-baseline gap-4 py-4">
                  <span className="min-w-0 leading-snug">
                    {title}
                    {note ? <span className="ml-2 text-ink-3">· {note}</span> : null}
                  </span>
                  <span className="tnum ml-auto shrink-0 font-medium">{cost} stamps</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-[46ch] leading-relaxed text-ink-2">
              There is no second kind of reward to remember. A full card is simply the thing on the
              board that costs a full card.
            </p>
          </div>

          <div>
            <p className="label">What lands on your screen</p>
            <div className="panel settle mt-4 flex items-start gap-5 p-6">
              <span className="mt-0.5 shrink-0 text-ink-3" aria-hidden>
                <GiftIcon />
              </span>
              <div className="min-w-0">
                <p className="label">Waiting</p>
                <p className="mt-2 font-display text-xl font-bold leading-tight tracking-[-0.025em]">
                  A bag of beans to take home
                </p>
                <p className="tnum mt-2 text-ink-2">Paid with 25 stamps</p>
              </div>
            </div>
            <p className="mt-6 max-w-[46ch] leading-relaxed text-ink-2">
              Whatever they pick turns up here the moment they tap it — they carry no code and show
              you nothing. You hand it over, it drops off the queue, and the same one can never go
              out twice.
            </p>
          </div>
        </div>
      </Section>

      {/* --- Questions worth a straight answer -------------------------------------------- */}
      <Section title="Straight answers">
        <div className="max-w-[68ch] border-t border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center gap-4 py-5 font-display text-[1.0625rem] font-bold tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">{q}</span>
                <span
                  className="ml-auto shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-45"
                  aria-hidden
                >
                  <PlusMark />
                </span>
              </summary>
              <p className="max-w-[60ch] pb-6 leading-relaxed text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* --- The close -------------------------------------------------------------------- */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-28 pt-8 sm:px-8">
        <div className="panel px-6 py-12 text-center sm:px-10 sm:py-16">
          <h2 className="mx-auto max-w-[24ch] text-[2rem] sm:text-[2.75rem]">
            Your card can exist before the shop closes today
          </h2>
          <p className="mx-auto mt-5 max-w-[52ch] text-lg leading-relaxed text-ink-2">
            Name it, build it, tape the QR by the till. The first stamp of the evening can be a real
            one.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link href="/back-room" className="btn btn-primary btn-lg">
              Open your shop
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

/** One rhythm for every band on the page: more room above a heading than below it. */
function Section({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-line">
      <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
        <h2 className="max-w-[24ch] text-[2rem] sm:text-[2.5rem]">{title}</h2>
        {lead && <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-ink-2">{lead}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}


const PlusMark = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    aria-hidden
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);
