import type { WheelSlot } from "./activity-types";

/** Picks a slot index by weight. `roll` is a random number in [0, 1). */
export function pickSlot(slots: WheelSlot[], roll: number): number {
  const total = slots.reduce((sum, s) => sum + s.weight, 0);
  let target = roll * total;
  for (let i = 0; i < slots.length; i += 1) {
    target -= (slots[i] as WheelSlot).weight;
    if (target < 0) return i;
  }
  return slots.length - 1;
}
