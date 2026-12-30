import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlaceDetailModal from "@/components/place-detail-modal";
import { fetchJsonCached } from "@/utils/fetch-json";

vi.mock("@/utils/fetch-json", () => ({ fetchJsonCached: vi.fn() }));
vi.mock("@/components/place-mini-map", () => ({ default: () => null }));

const labels = (...places: [name: string, lng: number, schoolCount: number][]) => ({
  features: places.map(([name, lng, schoolCount]) => ({
    properties: { name, schools: { schoolCount } },
    geometry: { coordinates: [lng, 34] },
  })),
});
const LABELS = {
  county: labels(["Riverside", -116, 587], ["Orange", -117.8, 600]),
  city: labels(["Corona", -117.6, 34], ["Norco", -117.5, 9]),
};

const modal = (placeType: "county" | "city", placeName: string, open = true) => (
  <PlaceDetailModal open={open} onClose={() => {}} onNavigate={() => {}} placeType={placeType} placeName={placeName} />
);

describe("PlaceDetailModal", () => {
  /** Files about counties arrive at once, files about cities when the test says so. */
  let finishCityDownloads: (how: "arrive" | "fail") => Promise<void>;

  beforeEach(() => {
    const pending: ((how: "arrive" | "fail") => void)[] = [];
    vi.mocked(fetchJsonCached).mockReset().mockImplementation((url) => {
      const type = url.includes("city") ? "city" : "county";
      const data = url.includes("labels") ? LABELS[type] : { summary: `About the ${type}` };
      if (type === "county") return Promise.resolve(data);
      return new Promise((resolve, reject) => {
        pending.push((how) => (how === "arrive" ? resolve(data) : reject(new Error("Offline"))));
      });
    });
    finishCityDownloads = (how) => act(async () => pending.splice(0).forEach((finish) => finish(how)));
  });

  it("offers every place in the search at once, and downloads its numbers ahead", () => {
    render(modal("city", "Corona"));
    const search = (text: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
    search("santa mon");
    expect(screen.getByText("Santa Mon")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Counties" }));
    search("santa mon");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    expect(fetchJsonCached).toHaveBeenCalledWith(expect.stringContaining("county-labels"));
  });

  it("keeps loading when the data of the previous place arrives first", async () => {
    const { rerender } = render(modal("county", "Riverside"));
    rerender(modal("city", "Corona"));
    await act(async () => {}); // lets the county's data arrive
    expect(screen.getByText("Loading Corona...")).toBeInTheDocument();
  });

  it.each(["arrive", "fail"] as const)("keeps the place on screen when downloads for the previous one %s late", async (how) => {
    const { rerender } = render(modal("county", "Riverside"));
    expect(await screen.findByText("587")).toBeInTheDocument();

    rerender(modal("city", "Corona"));
    expect(screen.getByText("Loading Corona...")).toBeInTheDocument();
    rerender(modal("county", "Riverside"));
    await finishCityDownloads(how);

    expect(screen.getByText("587")).toBeInTheDocument();
    expect(screen.getByText("About the county")).toBeInTheDocument();
  });

  it("opens a place at its top with the focus on it, and Back returns to the old position", async () => {
    const { rerender } = render(modal("county", "Riverside"));
    const content = () => screen.getByRole("region");
    const show = async (...place: Parameters<typeof modal>) => {
      rerender(modal(...place));
      await finishCityDownloads("arrive");
    };
    const cityLink = await screen.findByRole("link", { name: "Corona" });
    content().scrollTop = 900;
    cityLink.focus();

    fireEvent.click(cityLink);
    await show("city", "Corona");
    expect(content().scrollTop).toBe(0);
    expect(content()).toHaveFocus();
    expect(content()).toHaveAccessibleName("Corona, California");

    await show("county", "Riverside"); // Back
    expect(content().scrollTop).toBe(900);

    await show("city", "Corona"); // Forward
    fireEvent.click(screen.getByRole("link", { name: "Riverside County" }));
    await show("county", "Riverside");
    expect(content().scrollTop).toBe(0);
  });

  it("forgets the old position when it is closed", async () => {
    const { rerender } = render(modal("county", "Riverside"));
    const cityLink = await screen.findByRole("link", { name: "Corona" });
    screen.getByRole("region").scrollTop = 900;
    fireEvent.click(cityLink);

    rerender(modal("county", "Riverside", false));
    rerender(modal("county", "Riverside"));
    expect(await screen.findByText("587")).toBeInTheDocument();
    expect(screen.getByRole("region").scrollTop).toBe(0);
  });
});
