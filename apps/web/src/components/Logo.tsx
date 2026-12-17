import { cn } from "../lib/cn";

export function Logo({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-extrabold tracking-tight", dark ? "text-white" : "text-text", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white shadow-sm" aria-hidden>
        <svg viewBox="0 0 32 32" className="size-5"><path d="M9 9h14v4H13v3h8v4h-8v3H9z" fill="currentColor" /></svg>
      </span>
      <span className="text-lg">FlowDesk</span>
    </span>
  );
}
