import { describe, expect, it } from "vitest";
import { comparePassword, hashPassword } from "./password";

describe("password utilities", () => {
  it("hashes with bcrypt and verifies the right password", async () => {
    const hash = await hashPassword("correct horse 1");
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toContain("correct horse");
    expect(await comparePassword("correct horse 1", hash)).toBe(true);
  });

  it("rejects the wrong password", async () => {
    expect(await comparePassword("nope", await hashPassword("correct horse 1"))).toBe(false);
  });

  it("salts: same password hashes differently", async () => {
    expect(await hashPassword("same-pass-1")).not.toBe(await hashPassword("same-pass-1"));
  });
});
