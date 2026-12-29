import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

// NEXT_BUILD_LOWMEM=1 (default `npm run build`) — 1 compile worker. `build:fast` omits this.
const lowmem = process.env.NEXT_BUILD_LOWMEM === '1'

const publicHttps = (process.env.NEXT_PUBLIC_SERVER_URL || '').startsWith('https://')
const publicHost = URL.parse(process.env.NEXT_PUBLIC_SERVER_URL || '')?.hostname

// Baseline headers only — full CSP deferred (breaks Payload admin / Next inline scripts).
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  ...(publicHttps
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
]

const nextConfig: NextConfig = {
  // Required by Dockerfile (Next standalone output).
  output: 'standalone',
  // Uploads live on disk / symlink (start-standalone.sh). Never ship media into standalone.
  outputFileTracingExcludes: {
    '*': ['./media/**/*'],
  },
  // Portless: http://nazemi.localhost → app :4100 (Server Actions / HMR).
  // The configured server address is allowed too, so a dev server opened from another device hydrates.
  allowedDevOrigins: ['nazemi.localhost', ...(publicHost ? [publicHost] : [])],
  experimental: {
    ...(lowmem ? { cpus: 1 } : {}),
    serverActions: {
      // Prod apex/www + local portless. Stale proxy hosts normalized in start-standalone.
      allowedOrigins: ['nazemi.cz', 'www.nazemi.cz', 'nazemi.localhost', 'localhost:4100'],
    },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/api/preview',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      {
        // Media filenames are unique; long cache OK. Replace-same-name → short-circuit via new name.
        source: '/api/media/file/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ]
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
