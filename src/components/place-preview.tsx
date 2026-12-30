import AiSummary from "@/components/ai-summary";
import PlaceLinks from "@/components/place-links";
import PlaceTitle from "@/components/place-title";
import { fmtDec1, fmtInt, fmtPct, fmtUsd } from "@/utils/format-number";
import type { PlaceType } from "@/utils/place-slugs";
import { NEAREST_CITIES_COUNT, nearestPlaces, type PlaceFeature } from "@/utils/places";

/** The part of the map data that is shown here. Small places lack some of the numbers. */
interface PlaceNumbers {
  population?: number;
  density?: number;
  housing?: { homeValue?: number | null; rent?: number | null; income?: number | null };
  poverty?: number;
  education?: { bachPlus?: number };
  age?: { medianAge?: number };
  crime?: { violentTotal?: number; propertyTotal?: number };
}

const KEY_NUMBERS: [label: string, value: (place: PlaceNumbers) => number | null | undefined, format: (v: number) => string][] = [
  ["Population", (p) => p.population, fmtInt],
  ["Density (/sq mi)", (p) => p.density, fmtInt],
  ["Median Home Value", (p) => p.housing?.homeValue, fmtUsd],
  ["Median Rent", (p) => p.housing?.rent, fmtUsd],
  ["Median Household Income", (p) => p.housing?.income, fmtUsd],
  ["Poverty Rate", (p) => p.poverty, fmtPct],
  ["Bachelor's Degree+", (p) => p.education?.bachPlus, fmtPct],
  ["Median Age", (p) => p.age?.medianAge, fmtDec1],
  ["Violent Crime (per 100K)", (p) => p.crime?.violentTotal, fmtDec1],
  ["Property Crime (per 100K)", (p) => p.crime?.propertyTotal, fmtDec1],
];

export interface PlacePreviewProps {
  placeType: PlaceType;
  placeName: string;
  /** All counties or all cities in the map data */
  features: PlaceFeature<PlaceNumbers>[];
  summary?: string;
}

/**
 * The text of a county/city page that is already in its HTML (see scripts/build-html-routes.mjs), so that search
 * engines and visitors can read it before the app has started. It looks like the place dialog that then replaces it.
 */
export default function PlacePreview({ placeType, placeName, features, summary }: PlacePreviewProps) {
  const place = features.find((f) => f.properties.name === placeName)!.properties;

  return (
    <main className="fixed inset-0 m-auto flex h-[90dvh] w-[95vw] max-w-4xl flex-col rounded-xl bg-white text-sm text-gray-700 leading-relaxed shadow-2xl md:w-[90vw]">
      <p className="border-b border-gray-200 px-5 py-3 text-base font-semibold text-gray-900">
        CaliVibe: {placeType === "county" ? "County" : "City"} Review
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <noscript>
          <p className="px-4 pt-4">The interactive map does not run without JavaScript. Please enable JavaScript in your browser.</p>
        </noscript>
        {/* The gaps are where the dialog has its place switcher and its tab: the text stays in place when it opens */}
        <div className="px-4 pt-[75px] sm:pt-[65px]">
          <PlaceTitle placeType={placeType} placeName={placeName} />
        </div>
        {summary && (
          <div className="mx-4 mt-12 rounded-lg border border-violet-200 bg-violet-50 p-4 text-sm text-gray-600 sm:mt-14">
            <AiSummary text={summary} />
          </div>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 pt-6 sm:grid-cols-5">
          {KEY_NUMBERS.map(([label, getValue, format]) => {
            const value = getValue(place);
            return value != null && (
              <div key={label}>
                <dt className="text-xs text-gray-500">{label}</dt>
                <dd className="font-semibold text-gray-900">{format(value)}</dd>
              </div>
            );
          })}
        </dl>
        <PlaceLinks
          placeType={placeType}
          placeName={placeName}
          nearestCities={placeType === "city" ? nearestPlaces(features, placeName, NEAREST_CITIES_COUNT) : []}
          onNavigate={() => {}}
        />
      </div>
    </main>
  );
}
