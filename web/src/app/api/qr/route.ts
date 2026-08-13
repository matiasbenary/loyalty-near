import QRCode from 'qrcode';
import { requireUser } from '@/lib/auth';
import { cardUrl, collectUrl, joinUrl } from '@/lib/qr-links';
import { currentEnrollCode, enrollCode, readSaleToken, requireShop, storeAccountId } from '@/lib/contract';

// PNGs, made here. The browser gets an <img src> to show and the same href to download — no canvas,
// no client library, no blob, no base64. Which also means the enrolment code never reaches a
// querystring: it is derived from the merchant's own session, right here.

/** Big enough to print and stick on a till, with the quiet zone a phone camera needs. */
const PNG = {
  width: 600,
  margin: 3,
  errorCorrectionLevel: 'M',
  color: { dark: '#17181cff', light: '#ffffffff' },
} as const;

async function png(text: string, filename: string) {
  // A Buffer is a Uint8Array, but only the latter is a BodyInit as far as the DOM types go.
  return new Response(new Uint8Array(await QRCode.toBuffer(text, PNG)), {
    headers: {
      'content-type': 'image/png',
      // Every URL names one fixed thing — an enrolment version, or a card — so it never changes.
      'cache-control': 'private, max-age=31536000, immutable',
      'content-disposition': `inline; filename="${filename}.png"`,
      // What the camera will read. The dashboard fetches this endpoint, so it can print the URL
      // under the QR without having to know how to build it.
      'x-qr-url': text,
    },
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sale = url.searchParams.get('sale');
  const card = url.searchParams.get('card');
  try {
    // The customer's own card, for a counter with a scanner. Public and harmless: an account id
    // credits stamps, it never spends them, and only the merchant can stamp anything.
    if (card) {
      if (!/^[a-z0-9._-]{2,64}$/.test(card)) throw new Error('That is not a card');
      return png(cardUrl(url.origin, card), 'card');
    }

    // One sale, on the till's screen. The token *is* the credential, so whoever holds it can
    // already collect and there is nothing left for a session to protect. Signed and single-use.
    if (sale) {
      const shop = requireShop(url.searchParams.get('shop') ?? '');
      // Reject a token this shop did not issue here, rather than printing a QR that dies on scan.
      readSaleToken(shop, sale);
      return png(collectUrl(url.origin, shop, sale), 'sale');
    }

    const ownerId = await requireUser(req);
    const shop = storeAccountId(ownerId);
    // A version pins the code, which is what makes caching it forever honest: an old QR keeps
    // showing the code it was printed with, dead or alive.
    const v = url.searchParams.get('v');
    const code = v ? enrollCode(shop, Number(v)) : await currentEnrollCode(ownerId);
    return png(joinUrl(url.origin, shop, code), 'join-qr');
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response((e as Error).message, { status: 400 });
  }
}
