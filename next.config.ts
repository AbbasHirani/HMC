import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== 'production';

// Content-Security-Policy tuned to what the site actually loads:
//  - Fonts are self-hosted via next/font, so no font CDN host is needed here.
//  - Google Maps embed (frame-src)
//  - Cloudinary images + videos (res.cloudinary.com)
//  - YouTube embeds (frame-src)
//  - same-origin /api/chat streaming (connect-src 'self')
// 'unsafe-inline' is needed for Next's inline bootstrap + inline JSON-LD/styles.
// In dev we additionally allow eval + websockets so HMR keeps working.
const csp = [
  `default-src 'self'`,
  `base-uri 'self'`,
  `object-src 'none'`,
  `frame-ancestors 'self'`,
  // img-src allows HTTPS image links pasted by admins across products in addition to Cloudinary.
  `img-src 'self' data: blob: https:`,
  // media-src allows Cloudinary, blob: (local admin previews), and pasted HTTPS video links
  // so <video src> is not blocked by CSP.
  `media-src 'self' blob: https:`,
  // Fonts are self-hosted via next/font (see layout.tsx) — no external font host needed.
  `font-src 'self'`,
  `style-src 'self' 'unsafe-inline'`,
  // posthog-js loads its runtime config and assets from us-assets.i.posthog.com,
  // a different host from the ingest endpoint. Without it here the browser
  // refuses both the config script and its fetch, and analytics silently
  // never initialises.
  `script-src 'self' 'unsafe-inline' https://us-assets.i.posthog.com${isDev ? " 'unsafe-eval'" : ''}`,
  `connect-src 'self' https://api.cloudinary.com https://us.i.posthog.com https://us-assets.i.posthog.com${isDev ? ' ws: wss:' : ''}`,
  `frame-src https://www.google.com https://maps.google.com https://www.youtube.com https://youtube.com`,
  `form-action 'self'`,
  `upgrade-insecure-requests`,
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
  },
  // The product sheet reads its fonts from disk at runtime, so they have to be
  // shipped with that function.
  outputFileTracingIncludes: {
    '/api/products/*/pdf': ['./public/fonts/*'],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async redirects() {
    return [
      // /catalogue?cat=X&sub=Y → /catalogue/X/Y  (more specific — must come first)
      {
        source: '/catalogue',
        has: [
          { type: 'query', key: 'cat', value: '(?<cat>[^&]+)' },
          { type: 'query', key: 'sub', value: '(?<sub>[^&]+)' },
        ],
        destination: '/catalogue/:cat/:sub',
        permanent: true,
      },
      // /catalogue?cat=X → /catalogue/X
      {
        source: '/catalogue',
        has: [{ type: 'query', key: 'cat', value: '(?<cat>[^&]+)' }],
        destination: '/catalogue/:cat',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
