const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const siteUrl = new URL(configuredSiteUrl);

export function absoluteUrl(path = "/") {
  return new URL(path, siteUrl).toString();
}

export function escapeJsonLd(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
