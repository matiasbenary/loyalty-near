import { PrivyClient } from '@privy-io/server-auth';

const privy = () =>
  new PrivyClient(process.env.NEXT_PUBLIC_PRIVY_APP_ID!, process.env.PRIVY_APP_SECRET!);

/** The relayer spends platform funds, so every request must prove who is asking. */
export async function requireUser(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) throw new Response('missing token', { status: 401 });
  try {
    return (await privy().verifyAuthToken(token)).userId;
  } catch {
    throw new Response('invalid token', { status: 401 });
  }
}
