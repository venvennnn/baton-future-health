import { describe, expect, it } from "vitest";
import { accountsEnabled } from "./flag";

describe("accounts flag", () => {
  it("is on only for the exact string true", () => {
    expect(accountsEnabled(undefined)).toBe(false);
    expect(accountsEnabled("")).toBe(false);
    expect(accountsEnabled("1")).toBe(false);
    expect(accountsEnabled("TRUE")).toBe(false);
    expect(accountsEnabled("true")).toBe(true);
  });
});