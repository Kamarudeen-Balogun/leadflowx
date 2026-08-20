import { withSentryConfig } from '@sentry/nextjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allowed development origins
  allowedDevOrigins: ["chip-chaplain-tapeless.ngrok-free.dev"],

  // Enable experimental features for better performance
  experimental: {
    // Enable optimized package imports
    optimizePackageImports: ['@supabase/supabase-js', '@supabase/ssr', 'lucide-react', 'recharts'],
    // Keep the client-side Router Cache around longer so navigating back to a
    // page you just left reuses the cached RSC payload instead of refetching the
    // whole segment. Pairs with the client data cache (useCachedFetch /
    // DataProvider): the router keeps the rendered shell warm, the data cache
    // keeps the fetched data warm — together they remove the "reloads on every
    // visit" flash. `static` covers prefetched links; `dynamic` covers pages
    // navigated to without a prefetch.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },

  // Image optimization
  images: {
    // Enable image optimization
    formats: ['image/avif', 'image/webp'],
    // Remote image domains
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },

  // Headers for security and caching
  async headers() {
    return [
      {
        // Apply to all routes
        source: '/:path*',
        headers: [
          // Security headers
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
      {
        // Cache static assets - use regex without capturing groups
        source: '/:all*(ico|png|jpg|jpeg|gif|svg|webp|avif|woff|woff2|ttf|eot)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },

  // Redirects for cleaner URLs
  async redirects() {
    return [
      // Standalone features moved out of /settings to their own top-level URLs.
      // These 308s keep old bookmarks and OAuth callbacks working.
      { source: '/settings/lead-capture/:path*', destination: '/lead-capture/:path*', permanent: true },
      { source: '/settings/automation',          destination: '/automation',          permanent: true },
      { source: '/settings/audit-log',           destination: '/audit-log',           permanent: true },
      { source: '/settings/team',                destination: '/team',                permanent: true },
      { source: '/settings/subscription',        destination: '/subscription',        permanent: true },
      { source: '/settings/connected-accounts',  destination: '/connected-accounts',  permanent: true },
    ];
  },

  // Rewrites for API proxying if needed
  async rewrites() {
    return [
      // Add any rewrites here if needed
    ];
  },

  // Logging configuration
  logging: {
    fetches: {
      // SEC-A24: do NOT log full request URLs. Server-side fetches can carry
      // secrets in the query string (signed tracking links, reset/verify
      // tokens, provider keys), and fullUrl:true writes them verbatim to the
      // server logs. false (the Next.js default) logs only the path.
      fullUrl: false,
    },
  },

  // Output configuration for Vercel
  output: 'standalone',

  // Compression
  compress: true,

  // Power by header (security - hide framework info)
  poweredByHeader: false,

  // Strict mode for React
  reactStrictMode: true,
};

// Sentry configuration
const sentryConfig = {
  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
  
  // Suppresses source map uploading logs during build
  silent: true,
  
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  
  // For setting up source maps during build
  sourcemaps: {
    disable: process.env.NODE_ENV === 'development',
  },
  
  // Widen the circle of traced URLs
  widenClientFileUpload: true,
  
  // Transpiles and bundles additional files
  transpileClientSDK: true,
  
  // Routes browser requests to Sentry through a Next.js server route to avoid CORS issues
  tunnelRoute: '/monitoring',
  
  // Hides source maps from generated client bundles
  hideSourceMaps: true,
  
  // Webpack-specific options (updated from deprecated options)
  webpack: {
    // Tree-shake Sentry logger statements (replaces disableLogger)
    treeshake: {
      removeDebugLogging: true,
    },
    // Automatic Vercel Cron Monitors (replaces automaticVercelMonitors)
    automaticVercelMonitors: true,
  },
};

// Export with Sentry wrapper
export default withSentryConfig(nextConfig, sentryConfig);