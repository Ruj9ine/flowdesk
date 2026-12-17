import { describe, expect, it } from "vitest";
import { canRemoveMember, hasRole, perms } from "./permissions";

describe("frontend permission helpers (UX mirror of the API rules)", () => {
  it("orders roles", () => {
    expect(hasRole("OWNER", "ADMIN")).toBe(true);
    expect(hasRole("MEMBER", "ADMIN")).toBe(false);
    expect(hasRole(undefined, "MEMBER")).toBe(false);
  });
  it("derives capabilities", () => {
    expect(perms("MEMBER")).toMatchObject({ canInvite: false, canDeleteProject: false, canEditWorkspace: false });
    expect(perms("ADMIN")).toMatchObject({ canInvite: true, canDeleteProject: true, canDeleteWorkspace: false, canChangeRoles: false });
    expect(perms("OWNER")).toMatchObject({ canDeleteWorkspace: true, canChangeRoles: true });
  });
  it("limits who can be removed", () => {
    expect(canRemoveMember("ADMIN", "MEMBER", false)).toBe(true);
    expect(canRemoveMember("ADMIN", "ADMIN", false)).toBe(false);
    expect(canRemoveMember("MEMBER", "MEMBER", false)).toBe(false);
    expect(canRemoveMember("MEMBER", "MEMBER", true)).toBe(true);
    expect(canRemoveMember("OWNER", "ADMIN", false)).toBe(true);
  });
});
