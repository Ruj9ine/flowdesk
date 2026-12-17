import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";
import axios from "axios";
import { api, SESSION_EXPIRED_EVENT } from "../lib/api";
import type { User } from "../lib/types";
import { Spinner } from "../components/ui/Spinner";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);
const ME_KEY = ["me"];
/** After an explicit sign-out we must not remember the page the user was on as a post-login destination. */
let explicitLogout = false;

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: ME_KEY,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      try {
        return (await api.get("/auth/me")).data.data.user as User;
      } catch (e) {
        if (axios.isAxiosError(e) && e.response?.status === 401) return null;
        throw e;
      }
    },
  });

  const clearSession = useCallback(() => {
    // Drop every cached workspace/query, but keep the observed "me" query alive so the UI reacts.
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] });
    qc.setQueryData(ME_KEY, null);
  }, [qc]);

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, clearSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, clearSession);
  }, [clearSession]);

  const value = useMemo<AuthState>(
    () => ({
      user: user ?? null,
      loading: isLoading,
      login: async (email, password) => {
        qc.setQueryData(ME_KEY, (await api.post("/auth/login", { email, password })).data.data.user);
        explicitLogout = false;
      },
      register: async (name, email, password) => {
        qc.setQueryData(ME_KEY, (await api.post("/auth/register", { name, email, password })).data.data.user);
      },
      logout: async () => {
        explicitLogout = true;
        try { await api.post("/auth/logout"); } finally { clearSession(); }
      },
      setUser: (u) => qc.setQueryData(ME_KEY, (old: User | null | undefined) => ({ ...(old ?? {}), ...u })),
    }),
    [user, isLoading, qc, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** Gate for authenticated routes. Remembers where the user was heading. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="grid h-full place-items-center"><Spinner label="Loading your session" /></div>;
  if (!user) return <Navigate to="/login" replace state={explicitLogout ? undefined : { from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** Keeps signed-in users away from the login / register pages. */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="grid h-full place-items-center"><Spinner label="Loading" /></div>;
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? "/"} replace />;
  return <>{children}</>;
}
