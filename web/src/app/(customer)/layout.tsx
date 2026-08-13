import { ReactNode } from 'react';
import { Navigation } from '@/components/navigation';

/** No provider, no login, no auth bundle: a device key is the whole of a customer's identity. */
export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navigation home="/card" />
      {children}
    </>
  );
}
