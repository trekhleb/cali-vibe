/**
 * Post-build script: generates per-route index.html files with unique
 * <title>, <meta>, and OG tags for each single-layer route.
 * County and city pages also get their own text, shown until the app starts.
 *
 * Also generates:
 *  - dist/404.html (SPA fallback for GitHub Pages)
 *  - dist/sitemap.xml (path-based URLs)
 *
 * Run after `vite build`: node scripts/build-html-routes.mjs
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { detailPath, pagePath, SITE_ORIGIN, summaryPath } from "../src/utils/page-path.mjs";

const DIST = "dist";

export const BASE = "/cali-vibe";
export const ORIGIN = SITE_ORIGIN;

/**
 * When the pages last really changed (text, links or addresses), for <lastmod> in the sitemap.
 * Update these by hand: Google stops trusting dates that move with every deploy.
 */
const MAP_PAGES_CHANGED = "2026-12-30";
const PLACE_PAGES_CHANGED = "2026-12-30";

// ── SEO metadata per route slug ──────────────────────────────────────

const routesPath = join(fileURLToPath(import.meta.url), "../../src/utils/seo-routes.json");
export const ROUTES = JSON.parse(readFileSync(routesPath, "utf-8"));

// ── Template helpers ─────────────────────────────────────────────────

/**
 * Replace a meta/tag pattern in HTML with a new value.
 */
export function replaceTag(html, regex, replacement) {
  return html.replace(regex, replacement);
}

/**
 * Generate route-specific HTML from a template and route metadata.
 */
export function generateHtml(template, route, origin = ORIGIN, base = BASE) {
  const fullTitle = `${route.title} | CaliVibe`;
  const canonicalUrl = origin + pagePath(base, route.slug);

  let html = template;

  // <title>
  html = replaceTag(html, /<title>[^<]*<\/title>/, `<title>${fullTitle}</title>`);

  // <meta name="description">
  html = replaceTag(
    html,
    /<meta name="description" content="[^"]*"\s*\/>/,
    `<meta name="description" content="${route.desc}" />`,
  );

  // og:url
  html = replaceTag(
    html,
    /<meta property="og:url" content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${canonicalUrl}" />`,
  );

  // og:title
  html = replaceTag(
    html,
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${fullTitle}" />`,
  );

  // og:description
  html = replaceTag(
    html,
    /<meta property="og:description" content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${route.desc}" />`,
  );

  // twitter:title
  html = replaceTag(
    html,
    /<meta name="twitter:title" content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${fullTitle}" />`,
  );

  // twitter:description
  html = replaceTag(
    html,
    /<meta name="twitter:description" content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${route.desc}" />`,
  );

  // canonical
  html = replaceTag(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${canonicalUrl}" />`,
  );

  // JSON-LD url
  html = replaceTag(
    html,
    /"url":\s*"[^"]*"/,
    `"url": "${canonicalUrl}"`,
  );

  // The files that the app needs first: the browser starts downloading them right away.
  // The links must be in <head>: React empties #root when the app starts, which would cancel the downloads.
  const preloads = (route.preload ?? []).map((file) => `  <link rel="preload" href="${base}/data/${file}" as="fetch" crossorigin />\n  `);
  html = replaceTag(html, "</head>", `${preloads.join("")}</head>`);

  // The page's own text, instead of the text that all other pages share.
  // A function inserts it, because "$" has a special meaning in a replacement string.
  if (route.content) {
    html = replaceTag(html, /\s*<noscript>[\s\S]*<\/noscript>/, "");
    html = replaceTag(html, '<div id="root"></div>', () => `<div id="root">${route.content}</div>`);
    if (!html.includes(route.content)) throw new Error(`The text of ${route.slug} is missing: has <div id="root"> in index.html changed?`);
  }

  return html;
}

/**
 * Build sitemap XML content from routes.
 */
export function buildSitemapXml(routes, origin = ORIGIN, base = BASE) {
  const home = { slug: "", freq: "monthly", priority: "1.0" };
  const sitemapEntries = [home, ...routes].map(
    (r) =>
      `  <url>\n    <loc>${origin}${pagePath(base, r.slug)}</loc>\n    <lastmod>${r.changed ?? MAP_PAGES_CHANGED}</lastmod>\n    <changefreq>${r.freq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`,
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

${sitemapEntries.join("\n\n")}

</urlset>
`;
}

// ── Place (county/city) detail route helpers ─────────────────────────

const readJson = (path) => JSON.parse(readFileSync(path, "utf-8"));

/** The routes of all counties and cities in the map data, with the props of their PlacePreview. */
export function loadPlaceRoutes(dataDir) {
  return ["county", "city"].flatMap((type) => {
    const numbersFile = `california-${type}-labels.geojson`;
    const { features } = readJson(join(dataDir, numbersFile));
    const names = features.map((f) => f.properties.name).filter(Boolean).sort();

    return names.map((name) => {
      const displayName = type === "county" ? `${name} County` : name;
      const summaryFile = summaryPath(type, name);
      const hasSummary = existsSync(join(dataDir, summaryFile));
      return {
        slug: detailPath(type, name),
        title: `${displayName}, California — Demographics, Housing, Crime & More`,
        desc: `Explore ${displayName} demographics, housing costs, crime rates, education, schools, and more on the interactive CaliVibe California map.`,
        priority: type === "county" ? 0.6 : 0.5,
        freq: "yearly",
        changed: PLACE_PAGES_CHANGED,
        preload: hasSummary ? [numbersFile, summaryFile] : [numbersFile],
        preview: {
          placeType: type,
          placeName: name,
          features,
          summary: hasSummary ? readJson(join(dataDir, summaryFile)).summary : undefined,
        },
      };
    });
  });
}

// ── Main (only runs when executed directly) ──────────────────────────

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] === __filename) {
  const template = readFileSync(join(DIST, "index.html"), "utf-8");
  let generated = 0;

  // Layer routes (from seo-routes.json)
  for (const route of ROUTES) {
    const html = generateHtml(template, route);
    const dir = join(DIST, route.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), html);
    generated++;
  }

  // County/city detail routes (from GeoJSON data). Vite loads the app's component that renders their text.
  const placeRoutes = loadPlaceRoutes(join(DIST, "data"));
  const { createServer } = await import("vite"); // not at the top: the tests import this file, and Vite cannot load in their simulated browser
  const vite = await createServer({
    appType: "custom",
    cacheDir: "node_modules/.vite/build-html-routes", // leaves the cache of "npm run dev" alone
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true }, // otherwise Vite scans the whole app in the background
  });
  const { default: PlacePreview } = await vite.ssrLoadModule("/src/components/place-preview.tsx");

  for (const route of placeRoutes) {
    const content = renderToStaticMarkup(createElement(PlacePreview, route.preview));
    const html = generateHtml(template, { ...route, content });
    const dir = join(DIST, route.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), html);
    generated++;
  }
  await vite.close();

  // 404.html (SPA fallback — generic meta tags)
  writeFileSync(join(DIST, "404.html"), template);

  // sitemap.xml (includes all routes: layer + place detail)
  const allRoutes = [...ROUTES, ...placeRoutes];
  writeFileSync(join(DIST, "sitemap.xml"), buildSitemapXml(allRoutes));

  console.log(`Generated ${generated} route HTML files (${ROUTES.length} layer + ${placeRoutes.length} place detail), 404.html, and sitemap.xml (${allRoutes.length + 1} URLs)`);
}
