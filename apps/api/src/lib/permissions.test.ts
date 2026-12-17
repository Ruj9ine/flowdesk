import { describe, expect, it } from "vitest";
import { can, canDeleteOwned, canInviteAs, canRemoveMember, hasRole } from "./permissions";

describe("role hierarchy", () => {
  it("orders OWNER > ADMIN > MEMBER", () => {
    expect(hasRole("OWNER", "ADMIN")).toBe(true);
    expect(hasRole("ADMIN", "ADMIN")).toBe(true);
    expect(hasRole("MEMBER", "ADMIN")).toBe(false);
  });
});

describe("action permissions", () => {
  it.each([
    ["MEMBER", "workspace:update", false],
    ["ADMIN", "workspace:update", true],
    ["ADMIN", "workspace:delete", false],
    ["OWNER", "workspace:delete", true],
    ["MEMBER", "project:create", true],
    ["MEMBER", "project:delete", false],
    ["ADMIN", "project:delete", true],
    ["ADMIN", "member:changeRole", false],
    ["OWNER", "member:changeRole", true],
    ["MEMBER", "member:invite", false],
  ] as const)("%s / %s => %s", (role, action, expected) => {
    expect(can(role, action)).toBe(expected);
  });
});

describe("resource-aware rules", () => {
  it("lets creators and admins delete owned resources", () => {
    expect(canDeleteOwned("MEMBER", "u1", "u1")).toBe(true);
    expect(canDeleteOwned("MEMBER", "u2", "u1")).toBe(false);
    expect(canDeleteOwned("ADMIN", "u2", "u1")).toBe(true);
  });

  it("restricts who admins can remove", () => {
    expect(canRemoveMember("ADMIN", "MEMBER", false)).toBe(true);
    expect(canRemoveMember("ADMIN", "ADMIN", false)).toBe(false);
    expect(canRemoveMember("ADMIN", "OWNER", false)).toBe(false);
    expect(canRemoveMember("OWNER", "ADMIN", false)).toBe(true);
    expect(canRemoveMember("MEMBER", "MEMBER", false)).toBe(false);
    expect(canRemoveMember("MEMBER", "MEMBER", true)).toBe(true);
  });

  it("restricts invitation roles", () => {
    expect(canInviteAs("OWNER", "ADMIN")).toBe(true);
    expect(canInviteAs("ADMIN", "ADMIN")).toBe(false);
    expect(canInviteAs("ADMIN", "MEMBER")).toBe(true);
    expect(canInviteAs("OWNER", "OWNER")).toBe(false);
  });
});
