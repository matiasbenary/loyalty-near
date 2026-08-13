/**
 * The one field at the counter, whatever was aimed at it: the customer's card. Their QR types its
 * own URL; a phone that will not scan gets the id read out and typed instead. Getting this wrong
 * means stamping nobody's card, so it has its own check — `scripts/scan-check.mjs`.
 */
export function readCard(text: string): string {
  const url = /[?&]card=([^&\s]+)/.exec(text);
  return (url ? decodeURIComponent(url[1]) : text).trim();
}
