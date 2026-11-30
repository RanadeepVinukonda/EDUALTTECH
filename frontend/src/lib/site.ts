// Canonical origin for metadata, OG tags, sitemap and structured data.
// Keep this free of request-scoped APIs (headers/cookies) so pages can be
// statically generated/cached instead of being rendered on every request.
// Set APP_BASE_URL at build time for a custom domain; otherwise use the
// production site URL as a safe default.
const DEFAULT_SITE_URL = "https://www.edualttech.com";

export async function siteUrl(): Promise<string> {
  const configured = process.env.APP_BASE_URL?.trim() || DEFAULT_SITE_URL;
  return configured.replace(/\/+$/, "");
}
