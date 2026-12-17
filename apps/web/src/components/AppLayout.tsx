import {
  Building2, Check, ChevronsUpDown, FolderKanban, LayoutDashboard, ListChecks, LogOut, Menu as MenuIcon, Plus, Settings, Users, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth";
import { useCurrentWorkspace } from "../features/workspace";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/api";
import { LAST_WORKSPACE_KEY, storage } from "../lib/storage";
import { useWorkspaces } from "../lib/queries";
import { Logo } from "./Logo";
import { Avatar } from "./ui/Avatar";
import { Menu, MenuItem } from "./ui/Menu";
import { ErrorState, PageSkeleton } from "./ui/States";
import { Button } from "./ui/Button";

const NAV = [
  { to: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "projects", label: "Projects", icon: FolderKanban },
  { to: "tasks", label: "Tasks", icon: ListChecks },
  { to: "members", label: "Members", icon: Users },
  { to: "overview", label: "Workspace", icon: Building2 },
];

function SidebarContent({ wid, onNavigate }: { wid: string; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5"><Logo dark /></div>
      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={`/w/${wid}/${to}`}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive ? "bg-white/10 text-white" : "text-ink-200 hover:bg-white/5 hover:text-white"
              )
            }
          >
            <Icon className="size-[18px]" aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-3 pb-4">
        <NavLink to="/settings" onClick={onNavigate} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-200 hover:bg-white/5 hover:text-white">
          <Settings className="size-[18px]" aria-hidden /> Settings
        </NavLink>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { wid, workspace, query } = useCurrentWorkspace();
  const { data: workspaces } = useWorkspaces();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawer = drawerPath === location.pathname; // closes automatically on navigation
  const setDrawer = (open: boolean) => setDrawerPath(open ? location.pathname : null);

  useEffect(() => { if (workspace) storage.set(LAST_WORKSPACE_KEY, workspace.id); }, [workspace]);

  if (query.isError) {
    const status = (query.error as { response?: { status?: number } })?.response?.status;
    return (
      <div className="grid min-h-full place-items-center p-6">
        <div className="w-full max-w-lg space-y-4">
          <ErrorState message={status === 404 ? "This workspace doesn’t exist or you’re not a member of it." : errorMessage(query.error)} onRetry={status === 404 ? undefined : () => void query.refetch()} />
          <div className="text-center"><Link to="/workspaces" onClick={() => storage.remove(LAST_WORKSPACE_KEY)}><Button variant="secondary">Choose a workspace</Button></Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 bg-ink-900 lg:block"><SidebarContent wid={wid} /></aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-ink-900 shadow-pop">
            <button aria-label="Close navigation" className="absolute right-3 top-4 rounded-md p-1 text-ink-200 hover:bg-white/10" onClick={() => setDrawer(false)}><X className="size-5" /></button>
            <SidebarContent wid={wid} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button aria-label="Open navigation" className="rounded-md p-2 text-muted hover:bg-black/5 lg:hidden" onClick={() => setDrawer(true)}><MenuIcon className="size-5" /></button>
            <Menu
              width="w-72"
              trigger={({ toggle, props }) => (
                <button {...props} onClick={toggle} aria-label="Switch workspace" className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-paper">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-100 text-sm font-bold text-brand-700">{(workspace?.name ?? "W")[0]!.toUpperCase()}</span>
                  <span className="min-w-0 text-left"><span className="block truncate text-sm font-bold leading-tight">{workspace?.name ?? "Loading…"}</span><span className="block text-[11px] capitalize leading-tight text-muted">{workspace?.role?.toLowerCase()}</span></span>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
                </button>
              )}
            >
              {(close) => (
                <>
                  <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Workspaces</p>
                  {(workspaces ?? []).map((w) => (
                    <MenuItem key={w.id} selected={w.id === wid} onClick={() => { close(); navigate(`/w/${w.id}/dashboard`); }}>
                      <span className="flex-1 truncate">{w.name}</span>{w.id === wid && <Check className="size-4" aria-hidden />}
                    </MenuItem>
                  ))}
                  <div className="my-1 border-t border-line" />
                  <MenuItem onClick={() => { close(); navigate("/workspaces"); }}><Plus className="size-4" aria-hidden /> Create or manage workspaces</MenuItem>
                </>
              )}
            </Menu>
          </div>

          <Menu
            align="right"
            width="w-60"
            trigger={({ toggle, props }) => (
              <button {...props} onClick={toggle} aria-label="Account menu" className="flex items-center gap-2 rounded-full p-1 hover:bg-paper">
                <Avatar name={user?.name ?? "?"} />
              </button>
            )}
          >
            {(close) => (
              <>
                <div className="px-3 py-2"><p className="truncate text-sm font-bold">{user?.name}</p><p className="truncate text-xs text-muted">{user?.email}</p></div>
                <div className="my-1 border-t border-line" />
                <MenuItem onClick={() => { close(); navigate("/settings"); }}><Settings className="size-4" aria-hidden /> Settings</MenuItem>
                <MenuItem danger onClick={() => { close(); void logout().then(() => navigate("/login")); }}><LogOut className="size-4" aria-hidden /> Sign out</MenuItem>
              </>
            )}
          </Menu>
        </header>

        <main id="main" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">{workspace ? <Outlet /> : <PageSkeleton />}</div>
        </main>
      </div>
    </div>
  );
}
