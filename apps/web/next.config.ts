import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The Nest API. The browser only talks to this app, which forwards API calls,
// so the refresh-token cookie stays same-origin and no CORS setup is needed.
const isPort3001 = process.argv.includes("3001") || process.env.PORT === "3001";
const apiUrl = process.env.API_URL?.trim() || (isPort3001 ? "http://127.0.0.1:3000" : "");

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    if (!apiUrl) return [];
    return [
      { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
      { source: "/graphql", destination: `${apiUrl}/graphql` },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
