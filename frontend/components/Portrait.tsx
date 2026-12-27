import { useEffect, useRef, useState } from "react";
import type { Philosopher } from "../lib/api";
import { secureUrl } from "../lib/clean";

export function initials(name: string): string {
  return name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
}

/** A portrait, or a typeset initial when there is no usable picture. */
export default function Portrait({ p, eager = false }: { p: Philosopher; eager?: boolean }) {
  const src = secureUrl(p.image_url);
  const [broken, setBroken] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);

  // The picture may have failed before React attached onError.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setBroken(src);
  }, [src]);

  return (
    <div className="portrait">
      {src && broken !== src ? (
        <img
          ref={ref} src={src} alt={`Portrait of ${p.philosopher_name}`}
          loading={eager ? "eager" : "lazy"} onError={() => setBroken(src)}
        />
      ) : (
        <span className="portrait-initial" aria-hidden="true">{p.philosopher_name[0]}</span>
      )}
    </div>
  );
}
