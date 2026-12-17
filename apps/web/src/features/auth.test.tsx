import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, USER } from "../test/utils";
import { ProtectedRoute, PublicOnlyRoute, useAuth } from "./auth";

vi.mock("../lib/api", async (orig) => ({
  ...(await orig<typeof import("../lib/api")>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));
import { api } from "../lib/api";
const mocked = vi.mocked(api);

const unauthorized = () => Object.assign(new Error("401"), { isAxiosError: true, response: { status: 401, data: { message: "Authentication required" } } });

function Probe() {
  const { user, logout } = useAuth();
  return <div><p>Hello {user?.name}</p><button onClick={() => void logout()}>Sign out</button></div>;
}

const tree = (
  <Routes>
    <Route path="/login" element={<PublicOnlyRoute><p>Login page</p></PublicOnlyRoute>} />
    <Route path="/secret" element={<ProtectedRoute><Probe /></ProtectedRoute>} />
  </Routes>
);

beforeEach(() => vi.resetAllMocks());

describe("authentication state and protected routes", () => {
  it("redirects anonymous visitors to the login page", async () => {
    mocked.get.mockRejectedValue(unauthorized());
    renderApp(tree, { route: "/secret" });
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("renders protected content for a signed-in user", async () => {
    mocked.get.mockResolvedValue({ data: { data: { user: USER } } });
    renderApp(tree, { route: "/secret" });
    expect(await screen.findByText("Hello Ada Lovelace")).toBeInTheDocument();
    expect(mocked.get).toHaveBeenCalledWith("/auth/me");
  });

  it("keeps signed-in users off the login page", async () => {
    mocked.get.mockResolvedValue({ data: { data: { user: USER } } });
    renderApp(
      <Routes>
        <Route path="/login" element={<PublicOnlyRoute><p>Login page</p></PublicOnlyRoute>} />
        <Route path="/" element={<p>Home</p>} />
      </Routes>,
      { route: "/login" }
    );
    expect(await screen.findByText("Home")).toBeInTheDocument();
  });

  it("clears the session on logout", async () => {
    mocked.get.mockResolvedValue({ data: { data: { user: USER } } });
    mocked.post.mockResolvedValue({ data: { data: { loggedOut: true } } });
    renderApp(tree, { route: "/secret" });
    (await screen.findByRole("button", { name: "Sign out" })).click();
    await waitFor(() => expect(mocked.post).toHaveBeenCalledWith("/auth/logout"));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });
});
