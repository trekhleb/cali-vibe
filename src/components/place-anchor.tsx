import type { MouseEvent, ReactNode } from "react";
import { detailUrl, type PlaceType } from "@/utils/place-slugs";

interface PlaceAnchorProps {
  type: PlaceType;
  name: string;
  onNavigate: (type: PlaceType, name: string) => void;
  className?: string;
  children: ReactNode;
}

/**
 * A real link to a county/city page, so search engines can follow it and visitors can open it in a new tab.
 * A plain click switches to the place without reloading the app.
 */
export default function PlaceAnchor({ type, name, onNavigate, className, children }: PlaceAnchorProps) {
  const handleClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(type, name);
  };

  return (
    <a href={detailUrl(type, name)} onClick={handleClick} className={className}>
      {children}
    </a>
  );
}
