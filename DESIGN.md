# Design

Recorded from the built world in `web/src`, not from intention. The direction contract
lives at the top of `web/src/app/layout.tsx` and ships inside every rendered page.

## The world: Countertop

A calm, light working surface. The tool recedes; the shop's card is the only loud object
on screen. Light was chosen from the use scene, not the category: setup happens on a
laptop in a back room and counter work happens on a phone at maximum brightness, often
under shop lighting or daylight.

Colour strategy is **restrained** — a neutral ground plus one accent — with a hard rule:
indigo marks only what the merchant can act on, and the merchant's own card colour is the
single saturated field anywhere in the product.

## Tokens

Defined in `web/src/app/globals.css` under `@theme`; use the Tailwind utilities they
generate (`bg-ground`, `text-ink-2`, `border-line`) rather than raw hex.

| Token | Value | Use |
|---|---|---|
| `--color-ground` | `#F5F5F2` | Page ground |
| `--color-paper` | `#FFFFFF` | Panels, fields, buttons that sit on the ground |
| `--color-sunk` | `#EFEFEB` | Hover ground for quiet controls and rows |
| `--color-ink` | `#17181C` | Body and headings; also the primary button's fill |
| `--color-ink-2` | `#5A5E66` | Secondary prose |
| `--color-ink-3` | `#8B8F97` | Micro-labels, placeholders, disabled text |
| `--color-line` | `#E6E6E1` | Hairline rules, dividers, panel borders |
| `--color-line-strong` | `#D3D3CC` | Field and control borders |
| `--color-accent` | `#3A31D8` | Selection, focus, links, "a full card" |
| `--color-accent-soft` | `#EEECFF` | Accent ground: selected segments, redemption receipt |
| `--color-danger` / `-soft` | `#B3261E` / `#FDECEA` | Errors only |

Radii: `--radius-panel` 14px, `--radius-control` 10px, cards 18px.
Shadows: `--shadow-raise` (panels, resting controls) and `--shadow-lift` (the card only) —
both carry an offset and a blur; there are no zero-offset halos and no hard block shadows.

## Type

- **Display** — Bricolage Grotesque Variable (`--font-display`), weight 700, tracking
  −0.025em, line-height 1.04, `text-wrap: balance`. Applies to `h1`–`h3` automatically.
- **Text** — Archivo Variable (`--font-sans`), the body default.
- **`.label`** — the only tracked type in the system: 11px, 600, uppercase, 0.08em,
  `--color-ink-3`. Used for field labels, step counters, and card micro-copy. Never stack
  one above a heading as an eyebrow.
- **`.tnum`** — tabular figures on every number that is read, compared, or counted:
  balances, goals, steppers, the customer list.

Both faces are self-hosted through `@fontsource-variable`; nothing loads from a CDN.

## Components

Primitives live in `web/src/components/ui.tsx`; the class definitions are in
`globals.css` under `@layer components`.

- **`Panel`** (`.panel`) — a sheet of paper: white, 1px `--color-line`, 14px radius,
  `--shadow-raise`. Panels never nest.
- **`Button`** (`.btn`) — `primary` (ink fill), `secondary` (paper + border), `quiet`
  (transparent). `size="lg"` gives a 56px target for counter work; the default is 44px.
  Every variant has hover, active, and disabled states.
- **`.field`** — level with the paper, marked by a hairline; focus is an accent border
  plus a 3px `--color-accent-soft` ring, never the browser default.
- **`.segment`** — the card-type selector. Pressed state is `aria-pressed="true"`, drawn
  as accent ground plus an inset accent ring, so the state is announced and visible.
- **`Alert`** — the one error surface: danger-soft ground, drawn icon, `role="alert"`.
- **Icons** — authored SVG in `ui.tsx`, one 1.75px stroke on a 24px box. No icon fonts, no
  emoji in chrome. Emoji appear only as *content*: the mark the merchant picks for their
  own card.

## The card

`web/src/components/card.tsx` — one component for every appearance of the shop's card:
the live preview while designing, the three examples on the welcome screen, and the
customer's real balance at the counter.

- Credit-card proportion (`aspect-[1.586]`), 18px radius, full-bleed merchant colour, an
  inner top highlight and `--shadow-lift` so it reads as an object on the surface.
- `onColor()` picks ink or white lettering from the face's relative luminance; every tint
  inside the card is derived from that foreground, never from the neutral gray scale.
- One mechanic, drawn one way: stamp dots, filled against unfilled, capped at twelve with
  the true goal in the caption.
- `balance` is optional. Omitted, the card shows the rule; supplied, it shows the
  customer's real progress.
- `reward` is a prop, not a config field: what a full card buys is an ordinary offer on the
  board, and the caller passes the one priced at `goal` so face and board cannot disagree.

## Motion

One authored moment, `.settle`: a finished card — and the redemption receipt — arrives
with a short blurred rise on an exponential ease-out. The counter's balance replays
`.tick` when it changes, so a stamp registers without the staff reading a number twice.
Both are disabled under `prefers-reduced-motion`. There is no scattered hover motion.

## Layout

- Two working widths: `max-w-6xl` for setup on a laptop, `max-w-md` for the counter on a
  phone. The counter is not the desktop layout narrowed; it is its own composition.
- Setup keeps the card preview sticky beside the form on `lg` and above, so the promise
  "it changes as you work" holds while scrolling.
- Space runs on one rhythm: tight inside a group, generous between them, more space above
  a heading than below it.
- Targets are 44px minimum, 56px for anything tapped at the counter.

## Rules that are easy to break

1. The merchant's colour is the only saturated field. Adding a second brand colour to a
   surface breaks the product's core promise that the card is theirs, not ours.
2. Indigo means actionable. It is not a decorative accent.
3. Never state anything the contract cannot back: there is no history, no analytics, no
   cashback, and no transferable stamps. The example shops are labelled synthetic.
4. Blockchain vocabulary stays out of the interface, error messages included.
