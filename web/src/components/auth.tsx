'use client';
import type { ReactNode } from 'react';
import { PrivyProvider, usePrivy, getAccessToken } from '@privy-io/react-auth';

export const useAuth = usePrivy;
export const getToken = getAccessToken;

export const Providers = ({ children }: { children: ReactNode }) => (
  <PrivyProvider appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}>{children}</PrivyProvider>
);
