import { describe, expect, it } from "vitest";
import { isCurrentSession, newPinProblem } from "@/lib/account-rules";
import { hashPin, newSalt, verifyPin } from "@/lib/pin-hash";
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

describe("new PIN from the teacher", () => {
  it("signs out devices that used the old PIN", () => {
    expect(isCurrentSession(1, 1)).toBe(true);
    expect(isCurrentSession(1, 2)).toBe(false);
    expect(isCurrentSession(2, 2)).toBe(true);
  });
  it("keeps older sessions signed in until the PIN changes", () => {
    expect(isCurrentSession(undefined, 1)).toBe(true);
    expect(isCurrentSession(undefined, 2)).toBe(false);
  });
  it("refuses a short PIN or one with spaces", () => {
    expect(newPinProblem("123")).not.toBeNull();
    expect(newPinProblem("12 34")).not.toBeNull();
    expect(newPinProblem("4821")).toBeNull();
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
