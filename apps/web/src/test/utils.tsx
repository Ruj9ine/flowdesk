import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../components/ui/Toast";
import { AuthProvider } from "../features/auth";

export const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

/** Renders with router, query client, toasts and (optionally) auth. */
export function renderApp(ui: ReactElement, { route = "/", auth = true }: { route?: string; auth?: boolean } = {}) {
  const client = makeClient();
  const tree = (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{auth ? <AuthProvider>{ui}</AuthProvider> : ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { client, ...render(tree) };
}

export const USER = { id: "u1", name: "Ada Lovelace", email: "ada@example.com", avatarUrl: null };
