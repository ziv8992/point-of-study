import Link from "next/link";

export function Logo({ size = "md", href = "/" }: { size?: "sm" | "md" | "lg"; href?: string }) {
  const s = size === "lg" ? "text-4xl md:text-5xl" : size === "sm" ? "text-lg" : "text-2xl";
  const box = size === "lg" ? "h-12 w-12 text-2xl" : size === "sm" ? "h-7 w-7 text-sm" : "h-9 w-9 text-lg";
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-display font-extrabold tracking-tight" dir="ltr">
      <span className={`grid place-items-center rounded-xl bg-gradient-to-br from-pink to-cyan text-white shadow-glow ${box}`}>▶</span>
      <span className={s}>
        <span className="text-ink">Point</span> <span className="text-ink/60">of</span>{" "}
        <span className="bg-gradient-to-l from-pink to-cyan bg-clip-text text-transparent">Study</span>
      </span>
    </Link>
  );
}
