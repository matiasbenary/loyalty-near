import Link from 'next/link';
import { ReactNode } from 'react';
import { Navigation } from '@/components/navigation';

/**
 * The one page a visitor sees before deciding anything, so it carries no auth bundle at all: a link
 * to `/back-room` does the work a mounted provider used to. That route already answers all three
 * cases — logged out, logged in with a shop, logged in without one — so the landing never has to
 * know which it is.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navigation>
        <Link href="/back-room" className="btn btn-secondary">
          Your shop
        </Link>
      </Navigation>
      {children}
    </>
  );
}
