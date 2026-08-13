import '@/app/globals.css';

import { ReactNode } from 'react';

// No providers here on purpose: Privy belongs to the merchant's side alone, and the screen a
// customer opens off a QR has to arrive light. Each route group mounts what it needs.

const CONTRACT = `<!--
THESIS: The shop's card is the only loud object in the product; the tool around
it is a quiet countertop. Refuses the dark themed crypto console and the
enamel-signage world it replaces.
OWN-WORLD: Countertop. Warm-neutral ground #F5F5F2, white paper panels,
hairline #E6E6E1 rules, 14px radii, soft offset shadows. Bricolage Grotesque
for headings at -0.025em, Archivo for text, one tracked uppercase micro-label.
Indigo #3A31D8 marks only what can be acted on; the merchant's own colour is
the sole saturated field, carried by the card at credit-card proportions.
STORY: A shop owner logs in, names the shop, builds a card that updates as they
type, and takes it to the counter — never learning it is on-chain.
FIRST VIEWPORT: Left, a large headline over one dark primary action; right, the
shop's card standing alone at full scale over its labelled example row.
FORM: The category standard, played straight, at Notion/Framer/Raycast craft;
taken as the standing exit after re-rolling seed fb9376df.
FINISH: unreviewed and undocumented is unfinished; this build ends with the
finish review, the verdict, and DESIGN.md
-->`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div hidden dangerouslySetInnerHTML={{ __html: CONTRACT }} />
        {children}
      </body>
    </html>
  );
}
