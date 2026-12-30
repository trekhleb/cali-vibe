import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import PlaceLinks from "@/components/place-links";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const hrefs = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));

describe("PlaceLinks", () => {
  it("links a city to its county and to nearby cities", async () => {
    const onNavigate = vi.fn();
    render(<PlaceLinks placeType="city" placeName="Vernon" nearestCities={["Maywood", "Huntington Park"]} onNavigate={onNavigate} />);
    expect(hrefs()).toEqual([`${base}/county/los-angeles/`, `${base}/city/maywood/`, `${base}/city/huntington-park/`]);

    await userEvent.click(screen.getByRole("link", { name: "Los Angeles County" }));
    expect(onNavigate).toHaveBeenCalledWith("county", "Los Angeles");
  });

  it("links a county to its neighbors and to all its cities", () => {
    render(<PlaceLinks placeType="county" placeName="Napa" nearestCities={[]} onNavigate={() => {}} />);
    expect(hrefs()).toEqual([
      ...["lake", "solano", "sonoma", "yolo"].map((slug) => `${base}/county/${slug}/`),
      ...["american-canyon", "calistoga", "napa", "st-helena", "yountville"].map((slug) => `${base}/city/${slug}/`),
    ]);
  });

  it("omits the city list for a county without cities", () => {
    render(<PlaceLinks placeType="county" placeName="Alpine" nearestCities={[]} onNavigate={() => {}} />);
    expect(screen.queryByText(/Cities in/)).not.toBeInTheDocument();
  });
});
