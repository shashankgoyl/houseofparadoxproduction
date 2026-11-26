import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Security headers for every page and API response (previously in netlify.toml).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [],
    // Cloudflare Workers has no built-in Next.js image optimiser; the site has no
    // raster images yet. Add a Cloudflare Images loader if photos are added later.
    unoptimized: true,
  },
  compress: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (e.g. the EMAIL binding).
initOpenNextCloudflareForDev();
