/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ["jose"],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: '*.supabase.co' }
    ]
  },
  // Phase 11 hardening. These are the headers with low risk of
  // breaking anything — HSTS, MIME-sniffing protection, clickjacking
  // protection, a conservative referrer policy, and a baseline CSP.
  // The CSP is deliberately not maximally strict: this app renders
  // React components with inline `style={{...}}` throughout (e.g.
  // TemplateThumbnail's scaled iframe sizing), which needs
  // `style-src 'unsafe-inline'` to keep working without a nonce-
  // based rework this sandbox has no way to test live. Script-src
  // similarly allows 'unsafe-inline'/'unsafe-eval' for Next's own
  // hydration — a nonce-based strict CSP is a real, worthwhile
  // tightening for later, once there's a live environment to verify
  // it against rather than risk silently breaking something that
  // currently works. See DECISIONS.md's Phase 11 entry.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-ancestors 'none'",
              "object-src 'none'",
              "base-uri 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
