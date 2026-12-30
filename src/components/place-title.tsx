import { LuLandmark, LuMapPin } from "react-icons/lu";
import type { PlaceType } from "@/utils/place-slugs";

/** The main heading of a county/city page, e.g. "Riverside County, California" */
export default function PlaceTitle({ placeType, placeName }: { placeType: PlaceType; placeName: string }) {
  const Icon = placeType === "county" ? LuLandmark : LuMapPin;
  return (
    <h1 className="flex items-center gap-2 text-xl text-gray-900 min-w-0">
      <Icon className="h-5 w-5 text-black flex-shrink-0" />
      <span className="truncate">
        <span className="font-bold">{placeType === "county" ? `${placeName} County` : placeName}</span>
        <span className="text-gray-400 font-normal">, California</span>
      </span>
    </h1>
  );
}
