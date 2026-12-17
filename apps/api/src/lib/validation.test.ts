import { describe, expect, it } from "vitest";
import { AppError, parse } from "./errors";
import { registerSchema, loginSchema } from "../modules/auth/auth.schemas";
import { createTaskSchema, listTasksQuery } from "../modules/tasks/task.schemas";
import { progressOf } from "../modules/projects/project.service";
import { slugify } from "./slug";

describe("auth schemas", () => {
  it("normalises email and accepts a valid registration", () => {
    const v = parse(registerSchema, { name: " Ada ", email: " ADA@Example.com ", password: "abcdefg1" });
    expect(v).toEqual({ name: "Ada", email: "ada@example.com", password: "abcdefg1" });
  });

  it.each([
    [{ name: "A", email: "a@b.co", password: "abcdefg1" }, "name"],
    [{ name: "Ada", email: "nope", password: "abcdefg1" }, "email"],
    [{ name: "Ada", email: "a@b.co", password: "short1" }, "password"],
    [{ name: "Ada", email: "a@b.co", password: "onlyletters" }, "password"],
  ])("rejects invalid input %#", (input, field) => {
    try {
      parse(registerSchema, input);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).statusCode).toBe(422);
      expect(Object.keys((e as AppError).details as object)).toContain(field);
    }
  });

  it("requires a password on login", () => {
    expect(() => parse(loginSchema, { email: "a@b.co", password: "" })).toThrow();
  });
});

describe("task schemas", () => {
  it("coerces due dates and rejects bad ones", () => {
    const ok = parse(createTaskSchema, { projectId: "p", title: "x", dueDate: "2030-01-02" });
    expect(ok.dueDate).toBeInstanceOf(Date);
    expect(() => parse(createTaskSchema, { projectId: "p", title: "x", dueDate: "banana" })).toThrow();
  });

  it("rejects unknown enum values and blank titles", () => {
    expect(() => parse(createTaskSchema, { projectId: "p", title: "x", status: "WAITING" })).toThrow();
    expect(() => parse(createTaskSchema, { projectId: "p", title: "   " })).toThrow();
  });

  it("parses list filters with CSV enums and caps page size", () => {
    const q = parse(listTasksQuery, { status: "TODO,DONE", priority: "HIGH", pageSize: "50" });
    expect(q.status).toEqual(["TODO", "DONE"]);
    expect(q.pageSize).toBe(50);
    expect(() => parse(listTasksQuery, { pageSize: "5000" })).toThrow();
    expect(() => parse(listTasksQuery, { status: "NOPE" })).toThrow();
  });
});

describe("optional text fields", () => {
  it("treats null and blank descriptions as 'no description'", () => {
    expect(parse(createTaskSchema, { projectId: "p", title: "x", description: null }).description).toBeNull();
    expect(parse(createTaskSchema, { projectId: "p", title: "x", description: "   " }).description).toBeNull();
    expect(parse(createTaskSchema, { projectId: "p", title: "x", description: " hi " }).description).toBe("hi");
  });
});

describe("service helpers", () => {
  it("computes project progress", () => {
    expect(progressOf(0, 0)).toBe(0);
    expect(progressOf(4, 1)).toBe(25);
    expect(progressOf(3, 1)).toBe(33);
    expect(progressOf(3, 3)).toBe(100);
  });

  it("slugifies names", () => {
    expect(slugify("  Café & Co.  ")).toBe("cafe-co");
    expect(slugify("***")).toBe("workspace");
  });
});
