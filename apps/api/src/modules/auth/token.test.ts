
import { describe, expect, it } from "vitest";
import {
  createAccessToken,
  verifyAccessToken,
} from "./token";

describe("Access token utilities", () => {
  it("creates and verifies a valid token", () => {
    const token = createAccessToken("user-123");

    expect(verifyAccessToken(token)).toBe("user-123");
  });

  it("rejects an invalid token", () => {
    expect(verifyAccessToken("invalid-token")).toBeNull();
  });

  it("rejects an empty token", () => {
    expect(verifyAccessToken("")).toBeNull();
  });
});
