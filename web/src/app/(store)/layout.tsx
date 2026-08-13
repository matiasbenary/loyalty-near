import { ReactNode } from 'react';
import { Providers } from '@/components/auth';
import { Navigation } from '@/components/navigation';
import { StoreNav } from '@/components/store-nav';

/** The merchant's side: this is the only place Privy is mounted. */
export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <Navigation>
        <StoreNav />
      </Navigation>
      {children}
    </Providers>
  );
}
