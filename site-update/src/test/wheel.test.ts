import { describe, expect, it } from "vitest";
import settings from "@/data/settings.json";
import { pickSlot } from "@/lib/wheel";

describe("pickSlot", () => {
  const slots = settings.wheel.slots;
  it("has 8 slots whose weights add up to 100", () => {
    expect(slots).toHaveLength(8);
    expect(slots.reduce((s, x) => s + x.weight, 0)).toBe(100);
  });
  it("maps the ends of the roll range to the first and last slot", () => {
    expect(pickSlot(slots, 0)).toBe(0);
    expect(pickSlot(slots, 0.9999)).toBe(slots.length - 1);
  });
  it("follows the weights", () => {
    expect(pickSlot(slots, 0.29)).toBe(0);
    expect(pickSlot(slots, 0.31)).toBe(1);
  });
});
