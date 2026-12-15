import { useState } from "react";

import type { Grave } from "../sim/types";
import { emblemUrl } from "./emblem";

/** A coin's artwork in a round frame, falling back to a drawn emblem. */
export function CoinImage({ grave, size, className = "" }: { grave: Grave; size: number; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = grave.image && failed !== grave.image ? grave.image : emblemUrl(grave);
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(grave.image)}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full border border-border bg-muted object-cover ${className}`}
    />
  );
}
