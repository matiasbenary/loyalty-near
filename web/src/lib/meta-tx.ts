/**
 * The two numbers the browser and the relay have to agree on to the digit. Gas goes *inside* the
 * bytes a device signs and is never sent on the wire — the relay uses its own copy to rebuild the
 * action — so a value here that differs by one fails every customer call with nothing but a
 * signature error to go on. One declaration, imported by both sides, so they cannot drift.
 *
 * Client-safe on purpose: no imports, so the browser can have it without the relayer coming along.
 */
export const GAS = 30n * 10n ** 12n;

/** Blocks a signed delegate action stays valid for — about two minutes. */
export const TTL = 120;
