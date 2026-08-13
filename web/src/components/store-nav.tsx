'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth';
import { Button } from '@/components/ui';

/** Where the merchant works. Wraps to a second line on a phone rather than scrolling out of reach. */
const LINKS = [
  ['/back-room', 'Back room'],
  ['/stamp', 'Stamp'],
  ['/hand-over', 'Hand over'],
  ['/board', 'Board'],
] as const;

/** The right-hand side of the bar, for the side of the counter that has a login. */
export const StoreNav = () => {
  const { ready, authenticated, user, login, logout } = useAuth();
  const pathname = usePathname();
  const who = user?.email?.address ?? user?.phone?.number ?? '';

  if (!ready) return null;
  if (!authenticated) return <Button onClick={login}>Log in</Button>;

  return (
    <div className="flex flex-wrap items-center gap-1">
      <nav className="flex items-center">
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? 'page' : undefined}
            className="btn btn-quiet px-2.5 aria-[current=page]:bg-sunk aria-[current=page]:text-ink"
          >
            {label}
          </Link>
        ))}
      </nav>
      {who && <span className="ml-2 hidden text-sm text-ink-2 lg:block">{who}</span>}
      <Button variant="secondary" onClick={logout} className="ml-1">
        Log out
      </Button>
    </div>
  );
};
