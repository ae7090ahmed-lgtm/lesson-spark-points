import badges from "@/data/badges.json";
import content from "@/data/content.json";
import shop from "@/data/shop.json";
import settings from "@/data/settings.json";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ActivityState, Failure, Lab, Puzzle, WheelSlot } from "./activity-types";
import { allQuestions, dailyIds, isoWeekKey, weeklyIds } from "./contest";
import { getLevelInfo } from "./levels";
import { cairoToday } from "./streak";
import { readStudentId } from "./student-auth.server";
import { pickSlot } from "./wheel";

type Progress = Record<string, number>;

interface Snap {
  id: string;
  classId: string;
  points: number;
  hints: number;
  badges: string[];
  progress: Progress;
  today: string;
}

interface Change {
  points?: number;
  hints?: number;
  badges?: string[];
  progress: Progress;
}

type Outcome<T> = Failure | { ok: true; change: Change; reply: T };
export type Done<T> = Failure | { ok: true; reply: T; state: ActivityState };

const puzzles = content.puzzles as unknown as Puzzle[];
const labs = content.labs as unknown as Lab[];
const slots = settings.wheel.slots as WheelSlot[];

function numbersOnly(value: unknown): Progress {
  const out: Progress = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (typeof v === "number") out[k] = v;
  }
  return out;
}

function randomFloat(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] as number) / 2 ** 32;
}
const randomInt = (n: number) => Math.floor(randomFloat() * n);

const keysWith = (progress: Progress, prefix: string) =>
  Object.keys(progress).filter((k) => k.startsWith(prefix));

const EQUIP_CATEGORIES = ["title", "frame", "skin", "theme"];

export function equippedOf(progress: Progress): Record<string, string> {
  const out: Record<string, string> = {};
  for (const category of EQUIP_CATEGORIES) {
    const index = progress[`eq:${category}`] ?? 0;
    const item = index > 0 ? shop.items[index - 1] : undefined;
    if (item && item.category === category) out[category] = item.id;
  }
  return out;
}

export function stateOf(s: Pick<Snap, "points" | "hints" | "progress" | "today">): ActivityState {
  const { progress, today } = s;
  const spinsToday = progress[`wheel:${today}`] ?? 0;
  const wheelLeft =
    Math.max(0, settings.dailyLimits.wheel - spinsToday) + (progress["wheel:bonus"] ?? 0);
  const totalCorrect = keysWith(progress, "ok:").reduce((sum, k) => sum + (progress[k] ?? 0), 0);
  const chestsEarned = Math.floor(totalCorrect / 3) + (progress["chests:bonus"] ?? 0);
  return {
    today,
    points: s.points,
    hints: s.hints,
    finishedLessons: keysWith(progress, "done:").length,
    wheelLeft,
    chestsEarned,
    chestsAvailable: Math.max(0, chestsEarned - (progress["chests:opened"] ?? 0)),
    puzzlesDone: keysWith(progress, "puz:").map((k) => k.slice(4)),
    labsDone: keysWith(progress, "lab:").map((k) => k.slice(4)),
    puzzlePlaysLeft: Math.max(
      0,
      settings.dailyLimits.puzzle - (progress[`plays:puzzle:${today}`] ?? 0),
    ),
    labPlaysLeft: Math.max(0, settings.dailyLimits.lab - (progress[`plays:lab:${today}`] ?? 0)),
    contestPlaysLeft: Math.max(
      0,
      settings.dailyLimits.contest - (progress[`plays:contest:${today}`] ?? 0),
    ),
    dailyDone: progress[`daily:${today}`] === 1,
    weeklyDone: progress[`weekly:${isoWeekKey(today)}`] === 1,
    wrongIds: keysWith(progress, "wrong:").map((k) => k.slice(6)),
    owned: keysWith(progress, "own:").map((k) => k.slice(4)),
    equipped: equippedOf(progress),
  };
}

async function readSnap(): Promise<Snap | null> {
  const id = await readStudentId();
  if (!id) return null;
  const { data: s } = await supabaseAdmin
    .from("students")
    .select("id,class_id,points,hints,badges,lesson_progress")
    .eq("id", id)
    .maybeSingle();
  if (!s) return null;
  return {
    id: s.id,
    classId: s.class_id,
    points: s.points,
    hints: s.hints,
    badges: s.badges,
    progress: numbersOnly(s.lesson_progress),
    today: cairoToday(),
  };
}

export async function loadActivityState(): Promise<ActivityState | null> {
  const snap = await readSnap();
  return snap ? stateOf(snap) : null;
}

/** Read, decide, write. The write only lands if nothing else changed the student meanwhile. */
async function mutate<T>(run: (s: Snap) => Outcome<T>): Promise<Done<T>> {
  const snap = await readSnap();
  if (!snap) return { ok: false, error: "سجّل دخولك الأول." };
  const outcome = run(snap);
  if (!outcome.ok) return outcome;

  const rev = snap.progress["rev"];
  const next = {
    points: outcome.change.points ?? snap.points,
    hints: outcome.change.hints ?? snap.hints,
    badges: outcome.change.badges ?? snap.badges,
    progress: { ...outcome.change.progress, rev: (rev ?? 0) + 1 },
  };
  const update = supabaseAdmin
    .from("students")
    .update({
      points: next.points,
      hints: next.hints,
      badges: next.badges,
      lesson_progress: next.progress,
    })
    .eq("id", snap.id);
  const guarded =
    rev === undefined
      ? update.is("lesson_progress->>rev", null)
      : update.eq("lesson_progress->>rev", String(rev));
  const { data: updated, error } = await guarded.select("id");
  if (error || !updated || updated.length === 0)
    return { ok: false, error: "حصلت مشكلة. جرّب تاني." };

  return {
    ok: true,
    reply: outcome.reply,
    state: stateOf({
      points: next.points,
      hints: next.hints,
      progress: next.progress,
      today: snap.today,
    }),
  };
}

export interface SpinReply {
  slotIndex: number;
  label: string;
  text: string;
}

export function spinWheel(): Promise<Done<SpinReply>> {
  return mutate<SpinReply>((s) => {
    const st = stateOf(s);
    if (st.finishedLessons < 1) return { ok: false, error: "خلّص درس الأول علشان العجلة تتفتح." };
    if (st.wheelLeft < 1) return { ok: false, error: "لفاتك خلصت النهاردة. ارجع بكره!" };

    const slotIndex = pickSlot(slots, randomFloat());
    const slot = slots[slotIndex] as WheelSlot;
    const progress = { ...s.progress };
    const spinsToday = progress[`wheel:${s.today}`] ?? 0;
    if (spinsToday < settings.dailyLimits.wheel) progress[`wheel:${s.today}`] = spinsToday + 1;
    else progress["wheel:bonus"] = (progress["wheel:bonus"] ?? 0) - 1;

    const change: Change = { progress };
    let text = "";
    if (slot.kind === "points") {
      change.points = s.points + slot.value;
      text = `كسبت ${slot.value} نقطة!`;
    } else if (slot.kind === "hint") {
      change.hints = s.hints + 1;
      text = "كسبت تلميح مجاني!";
    } else if (slot.kind === "spin") {
      progress["wheel:bonus"] = (progress["wheel:bonus"] ?? 0) + 1;
      text = "كسبت لفة زيادة! لف تاني.";
    } else if (slot.kind === "chest") {
      progress["chests:bonus"] = (progress["chests:bonus"] ?? 0) + 1;
      text = "كسبت صندوق كنز! افتحه من كنز المعلومات.";
    } else {
      const badge = badges[0];
      if (badge && !s.badges.includes(badge.id)) {
        change.badges = [...s.badges, badge.id];
        text = `كسبت شارة: ${badge.name}!`;
      } else {
        change.points = s.points + settings.activity.badgeDuplicatePoints;
        text = `الشارة معاك، فخدت ${settings.activity.badgeDuplicatePoints} نقطة بدلها!`;
      }
    }
    return { ok: true, change, reply: { slotIndex, label: slot.label, text } };
  });
}

export interface ChestReply {
  gem: string;
  points: number;
}

export function openChest(): Promise<Done<ChestReply>> {
  return mutate<ChestReply>((s) => {
    if (stateOf(s).chestsAvailable < 1)
      return { ok: false, error: "مفيش صناديق جاهزة. جاوب أسئلة أكتر!" };
    const { chestMin, chestMax } = settings.activity;
    const points = chestMin + randomInt(chestMax - chestMin + 1);
    const gem = content.gems[randomInt(content.gems.length)] as string;
    const progress = { ...s.progress, "chests:opened": (s.progress["chests:opened"] ?? 0) + 1 };
    return { ok: true, change: { points: s.points + points, progress }, reply: { gem, points } };
  });
}

export interface ClaimReply {
  awarded: number;
  limited: boolean;
  correct?: boolean;
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");
}

/** `answer`: the items in the order the student picked (order puzzle) or "left|right" pairs (match). */
export function claimPuzzle(id: string, answer: string[]): Promise<Done<ClaimReply>> {
  return mutate<ClaimReply>((s) => {
    const puzzle = puzzles.find((p) => p.id === id);
    if (!puzzle) return { ok: false, error: "البازل ده مش موجود." };
    const right =
      puzzle.type === "order"
        ? answer.length === puzzle.items.length &&
          puzzle.items.every((item, i) => answer[i] === item)
        : sameSet(
            answer,
            puzzle.pairs.map((p) => `${p[0]}|${p[1]}`),
          );
    if (!right) return { ok: false, error: "فيه حاجة غلط. جرّب تاني!" };

    const playsKey = `plays:puzzle:${s.today}`;
    const plays = s.progress[playsKey] ?? 0;
    if (plays >= settings.dailyLimits.puzzle) {
      return { ok: true, change: { progress: s.progress }, reply: { awarded: 0, limited: true } };
    }
    const first = s.progress[`puz:${id}`] !== 1;
    const awarded = first ? settings.activity.puzzleComplete : 0;
    const progress = { ...s.progress, [playsKey]: plays + 1, [`puz:${id}`]: 1 };
    return {
      ok: true,
      change: { points: s.points + awarded, progress },
      reply: { awarded, limited: false },
    };
  });
}

export function claimLab(id: string, prediction: number): Promise<Done<ClaimReply>> {
  return mutate<ClaimReply>((s) => {
    const lab = labs.find((l) => l.id === id);
    if (!lab || prediction < 0 || prediction >= lab.options.length)
      return { ok: false, error: "التجربة دي مش موجودة." };
    const correct = prediction === lab.answer;

    const playsKey = `plays:lab:${s.today}`;
    const plays = s.progress[playsKey] ?? 0;
    if (plays >= settings.dailyLimits.lab) {
      return {
        ok: true,
        change: { progress: s.progress },
        reply: { awarded: 0, limited: true, correct },
      };
    }
    const first = s.progress[`lab:${id}`] !== 1;
    const awarded = first
      ? settings.activity.labComplete + (correct ? settings.activity.labCorrectBonus : 0)
      : 0;
    const progress = { ...s.progress, [playsKey]: plays + 1, [`lab:${id}`]: 1 };
    return {
      ok: true,
      change: { points: s.points + awarded, progress },
      reply: { awarded, limited: false, correct },
    };
  });
}

// ---------------------------------------------------------------- shop

export interface ShopReply {
  text: string;
}

const levelOf = (points: number) => getLevelInfo(points).index;

export function buyItem(itemId: string): Promise<Done<ShopReply>> {
  return mutate<ShopReply>((s) => {
    const item = shop.items.find((i) => i.id === itemId);
    if (!item) return { ok: false, error: "الحاجة دي مش موجودة." };
    if (levelOf(s.points) < item.minLevel)
      return { ok: false, error: "محتاج مستوى أعلى علشان تشتريها." };
    if (s.points < item.price) return { ok: false, error: "نقاطك مش كفاية لسه. كمّل دروس وأنشطة!" };
    const consumable = item.category === "hint" || item.category === "spin";
    if (!consumable && s.progress[`own:${item.id}`] === 1)
      return { ok: false, error: "اشتريتها قبل كده." };

    const progress = { ...s.progress };
    const change: Change = { points: s.points - item.price, progress };
    if (item.category === "hint") change.hints = s.hints + 1;
    else if (item.category === "spin") progress["wheel:bonus"] = (progress["wheel:bonus"] ?? 0) + 1;
    else {
      progress[`own:${item.id}`] = 1;
      progress[`eq:${item.category}`] = shop.items.indexOf(item) + 1;
    }
    return {
      ok: true,
      change,
      reply: { text: consumable ? `اشتريت ${item.name}!` : `اشتريت ${item.name} ولبستها! 🎉` },
    };
  });
}

/** `itemId` null + `category` removes what the student wears in that category. */
export function equipItem(itemId: string | null, category: string): Promise<Done<ShopReply>> {
  return mutate<ShopReply>((s) => {
    if (!EQUIP_CATEGORIES.includes(category)) return { ok: false, error: "الفئة دي مش موجودة." };
    const progress = { ...s.progress };
    if (itemId === null) {
      progress[`eq:${category}`] = 0;
      return { ok: true, change: { progress }, reply: { text: "شلت الحاجة دي." } };
    }
    const item = shop.items.find((i) => i.id === itemId && i.category === category);
    if (!item || s.progress[`own:${item.id}`] !== 1)
      return { ok: false, error: "لازم تشتريها الأول." };
    progress[`eq:${category}`] = shop.items.indexOf(item) + 1;
    return { ok: true, change: { progress }, reply: { text: `لبست ${item.name}.` } };
  });
}

/** Uses one hint (the lesson page then hides two wrong options). */
export function spendHint(): Promise<Done<ShopReply>> {
  return mutate<ShopReply>((s) => {
    if (s.hints < 1)
      return { ok: false, error: "مفيش عندك تلميحات. اشتري من المتجر أو الف العجلة." };
    return {
      ok: true,
      change: { hints: s.hints - 1, progress: s.progress },
      reply: { text: "استخدمت تلميح." },
    };
  });
}

// ------------------------------------------------------ contests & review

export type ContestKind = "daily" | "quick" | "weekly";
export interface ContestPick {
  id: string;
  pick: number;
}
export interface ContestReply {
  correct: number;
  total: number;
  awarded: number;
  note: string;
}

const questionById = new Map(allQuestions.map((q) => [q.id, q]));

export function finishContest(
  kind: ContestKind,
  picks: ContestPick[],
): Promise<Done<ContestReply>> {
  return mutate<ContestReply>((s) => {
    const ids = picks.map((p) => p.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => !questionById.has(id))) {
      return { ok: false, error: "الإجابات مش مظبوطة." };
    }
    const c = settings.contest;
    const expected =
      kind === "daily" ? dailyIds(s.today) : kind === "weekly" ? weeklyIds(s.today) : null;
    if (expected ? !sameSet(ids, expected) : ids.length !== c.quickCount) {
      return { ok: false, error: "الأسئلة مش هي أسئلة المسابقة دي." };
    }

    const progress = { ...s.progress };
    let correct = 0;
    for (const p of picks) {
      if (questionById.get(p.id)?.answer === p.pick) correct += 1;
      else progress[`wrong:${p.id}`] = 1;
    }
    const total = picks.length;
    let awarded = 0;
    let note = "";

    if (kind === "quick") {
      const key = `plays:contest:${s.today}`;
      const plays = progress[key] ?? 0;
      if (plays >= settings.dailyLimits.contest)
        note = "خلّصت مسابقات النهاردة، فمفيش نقاط. ارجع بكره!";
      else {
        progress[key] = plays + 1;
        awarded = correct * c.quickPerCorrect;
      }
    } else if (kind === "daily") {
      if (progress[`daily:${s.today}`] === 1) note = "خدت جايزة تحدي النهاردة قبل كده.";
      else if (correct >= c.dailyPass) {
        progress[`daily:${s.today}`] = 1;
        awarded = settings.points.dailyChallenge;
        note = "عدّيت تحدي النهاردة!";
      } else note = `محتاج ${c.dailyPass} صح على الأقل. تقدر تجرب تاني.`;
    } else {
      const week = isoWeekKey(s.today);
      if (progress[`weekly:${week}`] === 1) note = "لعبت مسابقة الأسبوع ده قبل كده.";
      else {
        progress[`weekly:${week}`] = 1;
        awarded = correct * c.weeklyPerCorrect + (correct >= c.weeklyBonusAt ? c.weeklyBonus : 0);
      }
    }
    return {
      ok: true,
      change: { points: s.points + awarded, progress },
      reply: { correct, total, awarded, note },
    };
  });
}

export interface ReviewReply {
  cleared: number;
  awarded: number;
}

export function finishReview(picks: ContestPick[]): Promise<Done<ReviewReply>> {
  return mutate<ReviewReply>((s) => {
    const progress = { ...s.progress };
    let cleared = 0;
    let awarded = 0;
    for (const p of picks) {
      const q = questionById.get(p.id);
      if (!q || progress[`wrong:${p.id}`] !== 1)
        return { ok: false, error: "السؤال ده مش في مراجعتك." };
      if (q.answer !== p.pick) continue;
      delete progress[`wrong:${p.id}`];
      cleared += 1;
      if (progress[`rev:${p.id}`] !== 1) {
        progress[`rev:${p.id}`] = 1;
        awarded += settings.contest.reviewPoints;
      }
    }
    return {
      ok: true,
      change: { points: s.points + awarded, progress },
      reply: { cleared, awarded },
    };
  });
}

// ----------------------------------------------------------- leaderboard

export interface BoardRow {
  nickname: string;
  points: number;
  me: boolean;
}

/** Top 10 of the student's own class, by nickname only. Students can opt out. */
export async function loadLeaderboard(): Promise<{ rows: BoardRow[]; hidden: boolean } | null> {
  const snap = await readSnap();
  if (!snap) return null;
  const { data } = await supabaseAdmin
    .from("students")
    .select("id,nickname,points,lesson_progress")
    .eq("class_id", snap.classId)
    .order("points", { ascending: false })
    .limit(50);
  const rows = (data ?? [])
    .filter((r) => r.id === snap.id || numbersOnly(r.lesson_progress)["lb:optout"] !== 1)
    .slice(0, 10)
    .map((r) => ({ nickname: r.nickname, points: r.points, me: r.id === snap.id }));
  return { rows, hidden: snap.progress["lb:optout"] === 1 };
}

export function setLeaderboardVisible(visible: boolean): Promise<Done<ShopReply>> {
  return mutate<ShopReply>((s) => ({
    ok: true,
    change: { progress: { ...s.progress, "lb:optout": visible ? 0 : 1 } },
    reply: { text: visible ? "اسمك ظاهر في لوحة الشرف." : "اسمك مخفي من لوحة الشرف." },
  }));
}
