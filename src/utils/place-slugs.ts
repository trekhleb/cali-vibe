/**
 * Slug utilities for county/city detail page URLs.
 *
 * URL pattern: /cali-vibe/county/{slug}/  or  /cali-vibe/city/{slug}/
 * Example:     /cali-vibe/county/los-angeles/
 */

import { detailPath, nameToSlug, pagePath } from "@/utils/page-path.mjs";

export { detailPath, nameToSlug };

export type PlaceType = "county" | "city";

/** Resolve a slug back to the original name from a list of known names. */
export function slugToName(slug: string, allNames: string[]): string | null {
  return allNames.find((n) => nameToSlug(n) === slug) ?? null;
}

/** Build the full detail page URL (with base). */
export function detailUrl(type: PlaceType, name: string): string {
  return pagePath(import.meta.env.BASE_URL, detailPath(type, name));
}
