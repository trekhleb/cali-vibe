import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detailUrl, slugToName } from "../place-slugs";
import { citiesInCounty, countyOfCity, nearestPlaces, neighborsOfCounty, PLACE_NAMES } from "../places";
import { parseDetailRoute } from "../route-catalog";

const labels = (type: string) =>
  JSON.parse(readFileSync(`public/data/california-${type}-labels.geojson`, "utf-8")).features;
const names = (type: string): string[] => labels(type).map((f: any) => f.properties.name).sort();

describe("county and city names", () => {
  it.each(["county", "city"] as const)("cover exactly the %s names in the map data, in alphabetical order", (type) => {
    expect(PLACE_NAMES[type]).toEqual(names(type).sort((a, b) => a.localeCompare(b)));
  });

  it.each(["county", "city"] as const)("lead from every %s address back to that place", (type) => {
    const base = import.meta.env.BASE_URL;
    for (const name of PLACE_NAMES[type]) {
      const route = parseDetailRoute(detailUrl(type, name), base)!;
      expect(route.type).toBe(type);
      expect(slugToName(route.slug, PLACE_NAMES[type])).toBe(name);
    }
  });

  it("puts every city in exactly one county", () => {
    const cities = PLACE_NAMES.county.flatMap(citiesInCounty);
    expect(cities.sort()).toEqual(names("city"));
    expect(countyOfCity("Santa Monica")).toBe("Los Angeles");
    expect(countyOfCity("Nowhere")).toBeNull();
  });

  it("puts cities in the county that surrounds them on the map", () => {
    const isInside = ([x, y]: number[], ring: number[][]) => ring.reduce((odd, [x2, y2], i) => {
      const [x1, y1] = ring.at(i - 1)!;
      return y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1) ? !odd : odd;
    }, false);
    const counties = JSON.parse(readFileSync("public/data/california-counties.geojson", "utf-8")).features;
    const countyAt = (point: number[]) => counties.find(({ geometry: { type, coordinates } }: any) =>
      (type === "Polygon" ? [coordinates] : coordinates).some(([outline]: number[][][]) => isInside(point, outline)))?.properties.name;

    const located = labels("city").map((f: any) => ({ city: f.properties.name, onMap: countyAt(f.geometry.coordinates) }))
      .filter(({ onMap }: any) => onMap); // a few labels lie in the water
    expect(located.length).toBeGreaterThan(650);
    expect(located.filter(({ city, onMap }: any) => countyOfCity(city) !== onMap)).toEqual([]);
  });

  it("knows the neighbors of every county, in both directions", () => {
    expect(neighborsOfCounty("Los Angeles")).toEqual(["Kern", "Orange", "San Bernardino", "Ventura"]);
    for (const county of PLACE_NAMES.county) {
      expect(neighborsOfCounty(county)).not.toHaveLength(0);
      for (const neighbor of neighborsOfCounty(county)) expect(neighborsOfCounty(neighbor)).toContain(county);
    }
  });
});

describe("nearestPlaces", () => {
  const at = (name: string, lng: number, lat: number) => ({ properties: { name }, geometry: { coordinates: [lng, lat] } });

  it("returns the closest places first, without the place itself", () => {
    const features = [at("Far", -110, 34), at("Here", -118, 34), at("Near", -118.1, 34), at("Mid", -118, 35)];
    expect(nearestPlaces(features, "Here", 2)).toEqual(["Near", "Mid"]);
  });

  it("accounts for degrees of longitude being shorter than degrees of latitude", () => {
    const features = [at("Here", -120, 40), at("North", -120, 41), at("East", -118.8, 40)];
    expect(nearestPlaces(features, "Here", 1)).toEqual(["East"]);
  });

  it("returns nothing for an unknown place", () => {
    expect(nearestPlaces([at("Here", 0, 0)], "Nowhere", 5)).toEqual([]);
  });

  it("finds real neighbours in the map data", () => {
    expect(nearestPlaces(labels("city"), "Riverside", 10)).toContain("Jurupa Valley");
  });
});
