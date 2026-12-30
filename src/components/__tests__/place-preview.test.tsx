import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlaceDetailModal from "@/components/place-detail-modal";
import PlacePreview from "@/components/place-preview";
import { fetchJsonCached } from "@/utils/fetch-json";
import { buildSitemapXml, generateHtml, loadPlaceRoutes, ROUTES } from "../../../scripts/build-html-routes.mjs";

// All 755 places with their real data: slow on a busy machine
vi.setConfig({ testTimeout: 30000 });

// The dialog reads the same real files as the build script
vi.mock("@/utils/fetch-json", () => ({
  fetchJsonCached: vi.fn(async (url: string) => JSON.parse(readFileSync(url.replace(import.meta.env.BASE_URL, "public/"), "utf-8"))),
}));
vi.mock("@/components/place-mini-map", () => ({ default: () => null }));

const placeRoutes = loadPlaceRoutes("public/data");
const template = readFileSync("index.html", "utf-8");
const SHARED_TEXT = "What you can explore";

const texts = (selector: string) => [...document.querySelectorAll(selector)].map((el) => el.textContent!);
const links = () => [...document.querySelectorAll("a")].map((a) => `${a.textContent} ${a.getAttribute("href")}`);

beforeEach(() => vi.clearAllMocks());

describe("PlacePreview", () => {
  it.each([
    ["county", "Riverside", "Riverside County, California"],
    ["city", "Riverside", "Riverside, California"],
  ] as const)("says the same as the dialog that replaces it (%s %s)", async (type, name, title) => {
    const route = placeRoutes.find((r: any) => r.preview.placeType === type && r.preview.placeName === name)!;
    const { unmount } = render(<PlacePreview {...route.preview} />);
    const early = { labels: texts("dt"), numbers: texts("dd"), links: links() };
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByText(route.preview.summary!)).toBeInTheDocument();
    expect(screen.getByText(/^AI-Generated Summary/)).toBeInTheDocument();
    expect(early.numbers.length).toBeGreaterThan(5);
    unmount();

    render(<PlaceDetailModal open onClose={() => {}} onNavigate={() => {}} placeType={type} placeName={name} />);
    expect(await screen.findByText(route.preview.summary!)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(links()).toEqual(early.links);
    const rows = [...document.querySelectorAll("tr")].map((row) => [...row.cells].map((cell) => cell.textContent!.trim()));
    early.labels.forEach((label, i) => {
      // "Violent" in the dialog is "Violent Crime (per 100K)" here
      expect(rows.filter(([rowLabel, value]) => rowLabel && label.startsWith(rowLabel) && value === early.numbers[i])).toHaveLength(1);
    });

    // The page starts downloading the files of the dialog before the app runs
    const [head] = generateHtml(template, route).split("</head>");
    const preloads = [...head.matchAll(/<link rel="preload" href="([^"]+)" as="fetch" crossorigin \/>/g)].map((m) => m[1]);
    const downloads = new Set(vi.mocked(fetchJsonCached).mock.calls.map(([url]) => url));
    expect(preloads.sort()).toEqual([...downloads].sort());
  });

  it("shows only what is known about a place", () => {
    const features = [{ properties: { name: "Nowhere", population: 1234, poverty: 0 }, geometry: { coordinates: [-120, 36] } }];
    render(<PlacePreview placeType="city" placeName="Nowhere" features={features} />);
    expect(texts("dt")).toEqual(["Population", "Poverty Rate"]);
    expect(texts("dd")).toEqual(["1,234", "0.0%"]);
    expect(screen.queryByText(/AI-Generated/)).not.toBeInTheDocument();
  });
});

describe("HTML of the pages", () => {
  const [route] = placeRoutes;

  it("of every county and city has its own text instead of the shared text", () => {
    const sitemap = buildSitemapXml(placeRoutes);
    for (const route of placeRoutes) {
      const content = renderToStaticMarkup(<PlacePreview {...route.preview} />);
      const html = generateHtml(template, { ...route, content });
      expect(html).toContain(`<div id="root">${content}</div>`);
      expect(html).not.toContain(SHARED_TEXT);
      expect(html).toContain("Please enable JavaScript");

      expect(content).toContain(route.preview.placeName);
      expect(route.preview.summary).toBeTruthy();
      expect(content).not.toMatch(/<dd[^>]*>[^<]*(undefined|null|NaN)/);
      const paths = [...content.matchAll(/<a href="(\/[^"]+)"/g)].map((m) => m[1]);
      expect(paths.length).toBeGreaterThan(0);
      for (const path of paths) expect(sitemap).toContain(`<loc>https://trekhleb.dev${path}</loc>`);
    }
  });

  it("shows a summary as plain text, whatever it contains", () => {
    const summary = "1 < 2 <b>bold</b> $& </div><script>alert(1)</script>";
    const content = renderToStaticMarkup(<PlacePreview {...route.preview} summary={summary} />);
    document.body.innerHTML = generateHtml(template, { ...route, content });
    expect(texts("main p")).toContain(summary);
  });

  it("of the map pages keeps the shared text and an empty app container", () => {
    const html = generateHtml(template, ROUTES[0]);
    expect(html).toContain(SHARED_TEXT);
    expect(html).toContain('<div id="root"></div>');
    expect(html).not.toContain('rel="preload"');
  });

  it("is not created when the template has no place for the text", () => {
    expect(() => generateHtml(template.replace('<div id="root">', '<div id="app">'), { ...route, content: "<p>Own text</p>" })).toThrow(route.slug);
  });
});
