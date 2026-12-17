import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";

interface MenuProps { trigger: (p: { open: boolean; toggle: () => void; props: Record<string, unknown> }) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; width?: string }

export function Menu({ trigger, children, align = "left", width = "w-64" }: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), props: { "aria-haspopup": "menu", "aria-expanded": open } })}
      {open && (
        <div role="menu" className={cn("animate-pop absolute z-40 mt-2 rounded-xl border border-line bg-white p-1.5 shadow-pop", width, align === "right" ? "right-0" : "left-0")}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, onClick, danger, selected, ...rest }: { children: ReactNode; onClick?: () => void; danger?: boolean; selected?: boolean } & Record<string, unknown>) {
  return (
    <button role="menuitem" onClick={onClick} {...rest}
      className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-paper", danger && "text-rose-600 hover:bg-rose-50", selected && "bg-brand-50 font-semibold text-brand-700")}>
      {children}
    </button>
  );
}
