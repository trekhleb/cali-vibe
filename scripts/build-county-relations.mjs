/**
 * Build src/utils/county-relations.json: the neighbors and the cities/CDPs of every California county.
 *
 * Sources: US Census Bureau reference files (public domain)
 *   Places by County, 2020:  https://www2.census.gov/geo/docs/reference/codes2020/place_by_cou/st06_ca_place_by_county2020.txt
 *   County Adjacency, 2023:  https://www2.census.gov/geo/docs/reference/county_adjacency/county_adjacency2023.txt
 *
 * Covers exactly the places in public/data/california-*-labels.geojson and fails
 * if a county has no neighbors or a city cannot be matched to exactly one county.
 *
 * Usage: node scripts/build-county-relations.mjs
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CENSUS = "https://www2.census.gov/geo/docs/reference";
const PLACES_URL = `${CENSUS}/codes2020/place_by_cou/st06_ca_place_by_county2020.txt`;
const ADJACENCY_URL = `${CENSUS}/county_adjacency/county_adjacency2023.txt`;
const ROOT = fileURLToPath(new URL("..", import.meta.url));

const byName = (a, b) => a.localeCompare(b);
const readPlaces = (type) =>
  JSON.parse(readFileSync(`${ROOT}public/data/california-${type}-labels.geojson`, "utf-8")).features.map((f) => f.properties);

/** Download a "|"-separated file with a header line as a list of { column: value } rows. */
async function fetchRows(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const [header, ...lines] = (await res.text()).trim().split(/\r?\n/).map((line) => line.split("|"));
  return lines.map((line) => Object.fromEntries(header.map((column, i) => [column, line[i]])));
}

const [placeRows, adjacencyRows] = await Promise.all([fetchRows(PLACES_URL), fetchRows(ADJACENCY_URL)]);

const counties = {};
for (const { name } of readPlaces("county").sort((a, b) => byName(a.name, b.name))) {
  const neighbors = adjacencyRows
    .filter((row) => row["County Name"] === `${name} County, CA` && row["Neighbor Name"].endsWith(" County, CA"))
    .map((row) => row["Neighbor Name"].replace(" County, CA", ""))
    .filter((neighbor) => neighbor !== name); // the file lists every county as its own neighbor too
  if (neighbors.length === 0) throw new Error(`${name} County has no neighbors`);
  counties[name] = { neighbors: neighbors.sort(byName), cities: [] };
}

// "city|Alameda" / "cdp|Alamo" → county names. The type tells apart a city and a CDP that share a name.
const countiesOf = new Map();
for (const { TYPE, PLACENAME, COUNTYNAME } of placeRows) {
  const key = `${TYPE === "INCORPORATED PLACE" ? "city" : "cdp"}|${PLACENAME.replace(/ (city|town|CDP)$/, "")}`;
  countiesOf.set(key, [...(countiesOf.get(key) ?? []), COUNTYNAME.replace(/ County$/, "")]);
}
for (const { name, placeType } of readPlaces("city").sort((a, b) => byName(a.name, b.name))) {
  const matches = countiesOf.get(`${placeType}|${name}`) ?? [];
  if (matches.length !== 1) throw new Error(`${name} (${placeType}) matches ${matches.length} counties: ${matches}`);
  counties[matches[0]].cities.push(name);
}

// One county per line keeps the file readable and its diffs small
const lines = Object.entries(counties).map(([name, relations]) => `  ${JSON.stringify(name)}: ${JSON.stringify(relations)}`);
writeFileSync(`${ROOT}src/utils/county-relations.json`, `{\n${lines.join(",\n")}\n}\n`);
console.log(`${lines.length} counties, ${Object.values(counties).flatMap((c) => c.cities).length} cities`);
