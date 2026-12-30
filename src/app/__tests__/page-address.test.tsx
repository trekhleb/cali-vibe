import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import SEO_ROUTES from "@/utils/seo-routes.json";

vi.mock("@/components/map/california-map", () => ({ default: () => null }));
vi.mock("@/components/map/terrain-3d/california-3d-terrain", () => ({ default: () => null }));
vi.mock("@/components/place-mini-map", () => ({ default: () => null }));

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Open the app at a path, wait until it settles, and return every address it set on the way. */
async function openApp(path: string) {
  window.history.replaceState(null, "", `${base}/${path}`);
  document.head.innerHTML = `<link rel="canonical" href="initial"><meta property="og:url" content="initial">`;
  const replaceSpy = vi.spyOn(window.history, "replaceState");
  await act(async () => { render(<Home />); });
  return replaceSpy.mock.calls.map(([, , url]) => url);
}

/** The address bar, the canonical tag and og:url all name this page. */
function expectAddress(path: string) {
  expect({
    bar: window.location.origin + window.location.pathname,
    canonical: document.querySelector('link[rel="canonical"]')!.getAttribute("href"),
    ogUrl: document.querySelector('meta[property="og:url"]')!.getAttribute("content"),
  }).toEqual({
    bar: `${window.location.origin}${base}/${path}`,
    canonical: `https://trekhleb.dev${base}/${path}`,
    ogUrl: `https://trekhleb.dev${base}/${path}`,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("map view addresses", () => {
  it.each(SEO_ROUTES.map((r) => r.slug))("/%s/ keeps naming itself", async (slug) => {
    await openApp(`${slug}/`);
    expectAddress(`${slug}/`);
  });

  it("adds the final slash to an address opened without it", async () => {
    await openApp("housing/rent");
    expectAddress("housing/rent/");
  });

  it("keeps display settings in the address, but not in the canonical", async () => {
    await openApp("housing/?style=dark");
    expectAddress("housing/");
    expect(window.location.search).toBe("?style=dark");
  });

  it("shows the default view at the root address", async () => {
    await openApp("");
    expectAddress("");
  });

  it("leads from /temperature/ to the home page on a logo click, and Back returns", async () => {
    await openApp("temperature/");
    await userEvent.click(screen.getAllByTitle("Reset to defaults")[0]);
    expectAddress("");

    act(() => window.history.back());
    await waitFor(() => expectAddress("temperature/"));
  });
});

describe("county and city addresses", () => {
  // Riverside is a city and a county, Norco only a city, Mono only a county
  it.each([
    ["city/riverside/", "Riverside, California"],
    ["city/riverside", "Riverside, California"],
    ["city/norco/", "Norco, California"],
    ["county/riverside/", "Riverside County, California"],
    ["county/mono", "Mono County, California"],
  ])("opens /%s without passing through another address", async (opened, title) => {
    const address = opened.replace(/\/?$/, "/");
    expect(await openApp(opened)).toEqual([`${base}/${address}`]);
    expectAddress(address);
    expect(document.title.startsWith(title)).toBe(true);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("falls back to the home page for an unknown place", async () => {
    await openApp("city/nowhere/");
    expectAddress("");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("links from the home page to every county, and opens one from Explore areas", async () => {
    await openApp("");
    expect(document.querySelectorAll(`a[href^="${base}/county/"]`)).toHaveLength(58);

    await userEvent.click(screen.getByText("Explore areas"));
    await userEvent.click(within(screen.getByRole("dialog")).getByText("Mono"));
    expectAddress("county/mono/");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("follows links between places, and Back returns through them", async () => {
    const feature = (name: string, lng: number) => ({ properties: { name }, geometry: { type: "Point", coordinates: [lng, 34] } });
    const labels = { features: [feature("Riverside", -117.4), feature("Norco", -117.5), feature("Corona", -117.6)] };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => labels })));
    const relatedPlaces = async () => within(await screen.findByRole("navigation", { name: "Related places" }));

    await openApp("city/norco/");
    expect((await relatedPlaces()).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      `${base}/county/riverside/`, `${base}/city/riverside/`, `${base}/city/corona/`,
    ]);

    await userEvent.click((await relatedPlaces()).getByRole("link", { name: "Riverside" }));
    expectAddress("city/riverside/");
    await userEvent.click((await relatedPlaces()).getByRole("link", { name: "Riverside County" }));
    expectAddress("county/riverside/");

    for (const [address, title] of [["city/riverside/", "Riverside, California"], ["city/norco/", "Norco, California"]]) {
      act(() => window.history.back());
      await waitFor(() => expect(document.title.startsWith(title)).toBe(true));
      expectAddress(address);
    }
  });
});
