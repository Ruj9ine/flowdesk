import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "./Logo";

const POINTS = ["Kanban boards that persist every move", "Role-based workspaces for your whole team", "Live dashboards built from real task data"];

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-brand-800/40 blur-3xl" />
        <Logo dark />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Move work forward, together.</h2>
          <p className="mt-4 text-ink-200">Plan projects, assign tasks and see exactly where your team stands.</p>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-sm text-ink-100">
                <CheckCircle2 className="size-5 text-brand-300" aria-hidden /> {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-ink-400">© FlowDesk</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
          <p className="mt-6 text-center text-sm text-muted">{footer}</p>
        </div>
      </main>
    </div>
  );
}
