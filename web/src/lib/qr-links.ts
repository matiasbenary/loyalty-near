/**
 * The URLs the QRs encode. Shared so the caption printed under a QR is the same string the camera
 * reads — if they ever drift, the caption stops being proof that the QR points anywhere useful.
 */
export const joinUrl = (origin: string, shop: string, code: string) => `${origin}/join/${shop}?c=${code}`;

export const collectUrl = (origin: string, shop: string, token: string) =>
  `${origin}/collect/${shop}?t=${encodeURIComponent(token)}`;

/** The card in the customer's pocket: the merchant scans it and lands on the stamping screen. */
export const cardUrl = (origin: string, customer: string) =>
  `${origin}/stamp?card=${encodeURIComponent(customer)}`;
