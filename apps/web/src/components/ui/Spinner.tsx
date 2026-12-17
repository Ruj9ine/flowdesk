import { Loader2 } from "lucide-react";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted">
      <Loader2 className="size-5 animate-spin text-brand-600" aria-hidden />
      <span>{label}…</span>
    </div>
  );
}
