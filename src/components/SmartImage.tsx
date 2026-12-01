"use client";
import { useEffect, useState } from "react";

/** <img> that walks a fallback chain; renders nothing if every source fails (caller draws a gradient underneath). */
export function SmartImage({ srcs, alt, className, style }: { srcs: string[]; alt: string; className?: string; style?: React.CSSProperties }) {
  const [i, setI] = useState(0);
  const key = srcs.join("|");
  useEffect(() => setI(0), [key]);
  if (i >= srcs.length) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={srcs[i]} alt={alt} className={className} style={style} onError={() => setI((x) => x + 1)} draggable={false} />
  );
}
