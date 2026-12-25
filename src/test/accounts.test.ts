import { describe, expect, it } from "vitest";
import { hashPin, newSalt, verifyPin } from "@/lib/pin-hash";
import { credentialsProblem } from "@/lib/account-rules";
import { cairoToday, nextStreak } from "@/lib/streak";

describe("student PIN", () => {
  it("accepts the right PIN and refuses a wrong one", async () => {
    const salt = newSalt();
    const hash = await hashPin("4821", salt);
    expect(hash).not.toContain("4821");
    expect(await verifyPin("4821", salt, hash)).toBe(true);
    expect(await verifyPin("4822", salt, hash)).toBe(false);
  });
});

describe("daily streak", () => {
  it("starts at 1 on the first day", () => {
    expect(nextStreak(null, "2026-12-23", 0)).toBe(1);
  });
  it("grows by one on consecutive days, across a month boundary too", () => {
    expect(nextStreak("2026-12-22", "2026-12-23", 4)).toBe(5);
    expect(nextStreak("2026-11-30", "2026-12-01", 2)).toBe(3);
  });
  it("does not grow twice in the same day", () => {
    expect(nextStreak("2026-12-23", "2026-12-23", 5)).toBe(5);
  });
  it("restarts after a missed day", () => {
    expect(nextStreak("2026-12-20", "2026-12-23", 9)).toBe(1);
  });
  it("uses the Egyptian day", () => {
    expect(cairoToday(new Date("2026-12-22T22:30:00Z"))).toBe("2026-12-23");
  });
});

describe("student password", () => {
  it("needs at least 8 characters for a new account", () => {
    expect(credentialsProblem("ABC123", "نجم", "1234567", true)).not.toBeNull();
    expect(credentialsProblem("ABC123", "نجم", "12345678", true)).toBeNull();
  });
  it("lets an existing account type whatever it has", () => {
    expect(credentialsProblem("ABC123", "نجم", "4821", false)).toBeNull();
  });
});
