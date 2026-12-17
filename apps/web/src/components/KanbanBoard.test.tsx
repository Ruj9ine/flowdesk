import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderApp } from "../test/utils";
import { groupByStatus, KanbanBoard } from "./KanbanBoard";
import type { Task, TaskStatus } from "../lib/types";

const user = { id: "u1", name: "Ada Lovelace", email: "a@b.co", avatarUrl: null };
const task = (id: string, status: TaskStatus, extra: Partial<Task> = {}): Task => ({
  id, title: `Task ${id}`, description: null, status, priority: "MEDIUM", position: 1000, dueDate: null, completedAt: null,
  projectId: "p1", workspaceId: "w1", assigneeId: null, assignee: null, createdBy: user, project: { id: "p1", name: "Site" },
  createdAt: "2030-01-01T00:00:00Z", updatedAt: "2030-01-01T00:00:00Z", _count: { comments: 0 }, ...extra,
});

describe("KanbanBoard", () => {
  const tasks = [task("a", "TODO"), task("b", "TODO"), task("c", "IN_PROGRESS", { assignee: user, assigneeId: "u1", _count: { comments: 2 } }), task("d", "DONE")];

  it("groups tasks into the four status columns", () => {
    const cols = groupByStatus(tasks);
    expect(cols.TODO.map((t) => t.id)).toEqual(["a", "b"]);
    expect(cols.IN_REVIEW).toEqual([]);
  });

  it("renders every column with counts and cards", () => {
    renderApp(<KanbanBoard tasks={tasks} wid="w1" onAdd={vi.fn()} onMove={vi.fn()} />, { auth: false });
    const todo = screen.getByTestId("column-TODO");
    expect(within(todo).getByText("Task a")).toBeInTheDocument();
    expect(within(todo).getByText("Task b")).toBeInTheDocument();
    expect(within(screen.getByTestId("column-IN_REVIEW")).getByText("Drop tasks here")).toBeInTheDocument();
    expect(within(screen.getByTestId("column-IN_PROGRESS")).getByText("2")).toBeInTheDocument(); // comment count
  });

  it("moves a task with the card menu (keyboard/mouse alternative to dragging)", async () => {
    const onMove = vi.fn();
    renderApp(<KanbanBoard tasks={tasks} wid="w1" onAdd={vi.fn()} onMove={onMove} />, { auth: false });
    await userEvent.click(screen.getByRole("button", { name: "Actions for Task a" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "In review" }));
    expect(onMove).toHaveBeenCalledWith("a", "IN_REVIEW", null);
  });

  it("opens the add flow for a column", async () => {
    const onAdd = vi.fn();
    renderApp(<KanbanBoard tasks={tasks} wid="w1" onAdd={onAdd} onMove={vi.fn()} />, { auth: false });
    await userEvent.click(screen.getByRole("button", { name: "Add task to Done" }));
    expect(onAdd).toHaveBeenCalledWith("DONE");
  });
});
