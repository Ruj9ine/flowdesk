import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, USER } from "../test/utils";
import DashboardPage from "./DashboardPage";

vi.mock("../lib/api", async (orig) => ({
  ...(await orig<typeof import("../lib/api")>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));
import { api } from "../lib/api";

const dashboard = {
  projects: { total: 3, active: 2, completed: 1, onHold: 0, archived: 0 },
  tasks: { total: 10, completed: 4, assignedToMe: 3, overdue: 2, byStatus: { TODO: 3, IN_PROGRESS: 2, IN_REVIEW: 1, DONE: 4 } },
  upcomingDeadlines: [{ id: "t1", title: "Ship v1", dueDate: new Date(Date.now() + 86_400_000).toISOString(), priority: "HIGH", status: "TODO", projectId: "p1", project: { name: "Website" }, assignee: null }],
  recentActivity: [{ id: "a1", action: "task.created", entityType: "task", entityId: "t1", metadata: { title: "Ship v1" }, createdAt: new Date().toISOString(), actor: USER }],
  projectProgress: [{ id: "p1", name: "Website", status: "ACTIVE", dueDate: null, taskCount: 5, doneCount: 2, progress: 40 }],
};

beforeEach(() => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/auth/me") return { data: { data: { user: USER } } };
    if (url.endsWith("/dashboard")) return { data: { data: dashboard } };
    throw new Error(`unexpected ${url}`);
  });
});

describe("dashboard", () => {
  it("shows statistics from the API response", async () => {
    renderApp(<Routes><Route path="/w/:workspaceId/dashboard" element={<DashboardPage />} /></Routes>, { route: "/w/w1/dashboard" });
    expect(await screen.findByText("Welcome back, Ada")).toBeInTheDocument();
    const stat = (label: string) => screen.getByText(label).parentElement!;
    expect(within(stat("Total projects")).getByText("3")).toBeInTheDocument();
    expect(within(stat("Overdue tasks")).getByText("2")).toBeInTheDocument();
    expect(within(stat("Assigned to me (open)")).getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Website progress" })).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("Ship v1", { selector: "a" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /4 Done/ })).toBeInTheDocument();
  });
});
