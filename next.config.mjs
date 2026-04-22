/**
 * Next.js configuration for AuctionCloud AS.
 *
 * Rules enforced here:
 *  - reactStrictMode: true  — catches double-invocation bugs early in dev.
 *  - No TypeScript build errors ignored — project is pure JavaScript.
 *  - images.unoptimized: true — kept for Vercel sandbox compatibility.
 *
 * @see https://nextjs.org/docs/app/api-reference/next-config-js
 */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
}

export default nextConfig
