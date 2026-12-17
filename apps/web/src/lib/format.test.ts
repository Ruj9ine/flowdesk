import { afterEach, describe, expect, it, vi } from "vitest";
import { describeActivity, formatDate, fromDateInput, initials, isOverdue, timeAgo, toDateInput } from "./format";
import type { ActivityItem } from "./types";

afterEach(() => vi.useRealTimers());

const act = (action: string, metadata: ActivityItem["metadata"] = null): ActivityItem => ({
  id: "1", action, entityType: "task", entityId: "t", metadata, createdAt: new Date().toISOString(), actor: null,
});

describe("format helpers", () => {
  it("builds initials", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("  grace  ")).toBe("G");
    expect(initials("")).toBe("?");
  });

  it("flags overdue only for open tasks with a past due date", () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(isOverdue(past, "TODO")).toBe(true);
    expect(isOverdue(past, "DONE")).toBe(false);
    expect(isOverdue(future, "IN_PROGRESS")).toBe(false);
    expect(isOverdue(null, "TODO")).toBe(false);
  });

  it("round-trips date inputs in local time", () => {
    const iso = fromDateInput("2030-03-15")!;
    expect(toDateInput(iso)).toBe("2030-03-15");
    expect(fromDateInput("")).toBeNull();
    expect(toDateInput(null)).toBe("");
    expect(formatDate(null)).toBe("");
  });

  it("describes relative time", () => {
    vi.useFakeTimers().setSystemTime(new Date("2030-06-01T12:00:00Z"));
    expect(timeAgo("2030-06-01T11:59:50Z")).toBe("just now");
    expect(timeAgo("2030-06-01T11:30:00Z")).toBe("30m ago");
    expect(timeAgo("2030-06-01T07:00:00Z")).toBe("5h ago");
    expect(timeAgo("2030-05-29T12:00:00Z")).toBe("3d ago");
  });

  it("writes human sentences for activity", () => {
    expect(describeActivity(act("task.created", { title: "Fix bug" }))).toBe("created task “Fix bug”");
    expect(describeActivity(act("task.status_changed", { title: "Fix bug", to: "IN_REVIEW" }))).toBe("moved “Fix bug” to In review");
    expect(describeActivity(act("comment.created", { title: "Fix bug" }))).toBe("commented on “Fix bug”");
    expect(describeActivity(act("something.new"))).toBe("something new");
  });
});
