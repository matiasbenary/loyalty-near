/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['reown'],
  webpack: (config) => {
    // ponytail: Privy declares a long tail of optional Solana peers this app
    // never touches. Stub them rather than installing the whole Solana stack.
    // Drop this block if the app ever actually uses Solana wallets.
    config.resolve.fallback = {
      ...config.resolve.fallback,
      '@solana/kit': false,
      '@solana/sysvars': false,
      '@solana-program/token': false,
      '@solana-program/token-2022': false,
      '@solana-program/compute-budget': false,
      '@solana-program/system': false,
    };
    return config;
  },
};

module.exports = nextConfig;
