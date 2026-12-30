import PlaceAnchor from "@/components/place-anchor";
import type { PlaceType } from "@/utils/place-slugs";
import { citiesInCounty, countyOfCity, neighborsOfCounty } from "@/utils/places";

interface PlaceLinksProps {
  placeType: PlaceType;
  placeName: string;
  /** The closest cities to a city, nearest first */
  nearestCities: string[];
  onNavigate: (type: PlaceType, name: string) => void;
}

/** Links from a county/city page to the places around it. */
export default function PlaceLinks({ placeType, placeName, nearestCities, onNavigate }: PlaceLinksProps) {
  const county = placeType === "city" ? countyOfCity(placeName) : null;
  const groups: { title: string; type: PlaceType; names: string[] }[] = placeType === "city"
    ? [
      { title: "County", type: "county", names: county ? [county] : [] },
      { title: "Nearest cities", type: "city", names: nearestCities },
    ]
    : [
      { title: "Neighboring counties", type: "county", names: neighborsOfCounty(placeName) },
      { title: `Cities in ${placeName} County`, type: "city", names: citiesInCounty(placeName) },
    ];

  return (
    <nav aria-label="Related places" className="px-4 pb-4">
      {groups.filter(({ names }) => names.length > 0).map(({ title, type, names }) => (
        <div key={title}>
          <h3 className="pt-4 pb-2 text-xs font-semibold text-gray-900 uppercase tracking-wide">{title}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {names.map((name) => (
              <li key={name}>
                <PlaceAnchor
                  type={type}
                  name={name}
                  onNavigate={onNavigate}
                  className="inline-block rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  {type === "county" ? `${name} County` : name}
                </PlaceAnchor>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
