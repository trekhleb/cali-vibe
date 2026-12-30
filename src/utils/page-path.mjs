/**
 * The one place that decides what a CaliVibe page address looks like, and where a place's AI summary lies.
 * Shared by the app and by the post-build script (scripts/build-html-routes.mjs).
 *
 * Addresses end with a slash: GitHub Pages serves {path}/index.html at "{path}/"
 * and answers "{path}" with a 301 redirect to it.
 */

export const SITE_ORIGIN = "https://trekhleb.dev";

/**
 * @param {string} base Site base path, e.g. "/cali-vibe/" or "/cali-vibe"
 * @param {string} path Route path without outer slashes, e.g. "city/riverside"; "" for the home page
 * @returns {string} e.g. "/cali-vibe/city/riverside/"
 */
export function pagePath(base, path) {
  const root = base.replace(/\/$/, "");
  return path ? `${root}/${path}/` : `${root}/`;
}

/**
 * Convert a place name to a URL-safe slug.
 * @param {string} name e.g. "St. Helena"
 * @returns {string} e.g. "st-helena"
 */
export function nameToSlug(name) {
  return name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

/**
 * Route path of a county/city page.
 * @param {"county" | "city"} type
 * @param {string} name e.g. "St. Helena"
 * @returns {string} e.g. "city/st-helena"
 */
export function detailPath(type, name) {
  return `${type}/${nameToSlug(name)}`;
}

/**
 * Which set of AI summaries the site shows (public/data/descriptions/{version}/).
 * They are in the HTML of the county/city pages: after a switch, update PLACE_PAGES_CHANGED in scripts/build-html-routes.mjs.
 */
const DESCRIPTIONS_VERSION = "v1-opus";

/**
 * Where the AI summary of a county/city lies inside the data folder.
 * @param {"county" | "city"} type
 * @param {string} name e.g. "St. Helena"
 * @returns {string} e.g. "descriptions/v1-opus/city/st-helena.json"
 */
export function summaryPath(type, name) {
  return `descriptions/${DESCRIPTIONS_VERSION}/${detailPath(type, name)}.json`;
}
