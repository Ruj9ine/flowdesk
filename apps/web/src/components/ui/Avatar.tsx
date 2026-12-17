import { cn } from "../../lib/cn";
import { initials } from "../../lib/format";

const TONES = ["bg-indigo-100 text-indigo-700", "bg-sky-100 text-sky-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-700", "bg-violet-100 text-violet-700"];
const tone = (s: string) => TONES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];

export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      title={name}
      aria-label={name}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-bold",
        size === "sm" ? "size-6 text-[10px]" : size === "lg" ? "size-12 text-base" : "size-8 text-xs",
        tone(name),
        className
      )}
    >
      {initials(name)}
    </span>
  );
}
