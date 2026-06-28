import type { NextConfig } from "next";
import fs from "fs";

// Next.js 15.2+ blocks non-localhost origins from /_next/* dev-internal
// resources by default. When the dashboard is accessed over Tailscale, a LAN
// IP, or a reverse proxy, the browser receives the SSR HTML but the client
// bundle cannot finish hydrating because dev-resource requests are rejected —
// useEffect never fires, the CSRF token is never fetched, and the login form
// is stuck.
//
// Set DASHBOARD_ALLOWED_DEV_ORIGINS to a comma-separated list of hostnames or
// IPs to whitelist (e.g. "100.64.95.40,mybox.local,dashboard.example.com").
// Localhost is always allowed. Only reads in development; production builds
// ignore the setting.
const allowedDevOrigins = (process.env.DASHBOARD_ALLOWED_DEV_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Allow multiple instances to run concurrently from the same source directory
// by pointing each instance at its own build output dir (set via NEXT_DIST_DIR).
const distDir = process.env.NEXT_DIST_DIR ?? '.next';

// Load instance-specific env vars from DASHBOARD_ENV_FILE so they override .env.local.
// next.config.ts `env` block takes precedence over .env.local, solving the multi-instance isolation problem.
const instanceEnv: Record<string, string> = {};
const envFile = process.env.DASHBOARD_ENV_FILE;
if (envFile && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf-8').split('\n');
  for (const line of lines) {
    const m = line.match(/^([^#=\s][^=]*)=(.*)$/);
    if (m) instanceEnv[m[1].trim()] = m[2].trim();
  }
}

const nextConfig: NextConfig = {
  distDir,
  serverExternalPackages: ['better-sqlite3'],
  env: instanceEnv,
  ...(allowedDevOrigins.length > 0 && { allowedDevOrigins }),
  async headers() {
    return [
      {
        // Prevent aggressive caching of API routes and pages through the tunnel
        source: '/((?!_next/static).*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store, must-revalidate' },
        ],
      },
    ];
  },
};

export default nextConfig;
