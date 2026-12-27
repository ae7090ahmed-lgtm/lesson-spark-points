import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { claimLab, claimPuzzle, loadActivityState, openChest, spinWheel } from "./activity.server";

export const getActivityState = createServerFn({ method: "POST" }).handler(async () =>
  loadActivityState(),
);

export const spinTheWheel = createServerFn({ method: "POST" }).handler(async () => spinWheel());

export const openTreasure = createServerFn({ method: "POST" }).handler(async () => openChest());

export const finishPuzzle = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ id: z.string().min(1).max(20), answer: z.array(z.string().max(80)).max(20) })
      .parse(d),
  )
  .handler(async ({ data }) => claimPuzzle(data.id, data.answer));

export const finishLab = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ id: z.string().min(1).max(20), prediction: z.number().int().min(0).max(5) })
      .parse(d),
  )
  .handler(async ({ data }) => claimLab(data.id, data.prediction));

import {
  buyItem,
  equipItem,
  finishContest,
  finishReview,
  loadLeaderboard,
  setLeaderboardVisible,
  spendHint,
} from "./activity.server";

const picksSchema = z
  .array(z.object({ id: z.string().max(12), pick: z.number().int().min(0).max(3) }))
  .max(30);

export const buyShopItem = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ itemId: z.string().min(1).max(30) }).parse(d))
  .handler(async ({ data }) => buyItem(data.itemId));

export const wearItem = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ itemId: z.string().max(30).nullable(), category: z.string().max(12) }).parse(d),
  )
  .handler(async ({ data }) => equipItem(data.itemId, data.category));

export const consumeHint = createServerFn({ method: "POST" }).handler(async () => spendHint());

export const submitContest = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ kind: z.enum(["daily", "quick", "weekly"]), picks: picksSchema }).parse(d),
  )
  .handler(async ({ data }) => finishContest(data.kind, data.picks));

export const submitReview = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ picks: picksSchema }).parse(d))
  .handler(async ({ data }) => finishReview(data.picks));

export const getLeaderboard = createServerFn({ method: "POST" }).handler(async () =>
  loadLeaderboard(),
);

export const showOnLeaderboard = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ visible: z.boolean() }).parse(d))
  .handler(async ({ data }) => setLeaderboardVisible(data.visible));
