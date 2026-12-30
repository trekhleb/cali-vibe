import { useEffect, useLayoutEffect, useRef } from "react";
import { detailPath, type PlaceType } from "@/utils/place-slugs";

interface PlaceSwitchOptions {
  open: boolean;
  loading: boolean;
  placeType: PlaceType;
  placeName: string;
  onNavigate?: (type: PlaceType, name: string) => void;
}

/**
 * Scroll position and keyboard focus when an open place page switches to another place:
 * the next place starts at its top, and Back returns to where the visitor left the previous one.
 */
export function usePlaceSwitch({ open, loading, placeType, placeName, onNavigate }: PlaceSwitchOptions) {
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<Record<string, number>>({});
  const place = detailPath(placeType, placeName);

  const goToPlace = (type: PlaceType, name: string) => {
    scrollPositions.current[place] = contentRef.current?.scrollTop ?? 0;
    scrollPositions.current[detailPath(type, name)] = 0;
    onNavigate?.(type, name);
  };

  useLayoutEffect(() => {
    if (contentRef.current && !loading) contentRef.current.scrollTop = scrollPositions.current[place] ?? 0;
  }, [place, loading]);

  useEffect(() => {
    if (!open) scrollPositions.current = {};
  }, [open]);

  // The link or search result that led here is gone: move the focus to the new content
  // instead of losing it behind the dialog
  useEffect(() => {
    const content = contentRef.current;
    if (document.activeElement === document.body || content?.contains(document.activeElement)) {
      content?.focus({ preventScroll: true });
    }
  }, [place]);

  return { contentRef, goToPlace };
}
