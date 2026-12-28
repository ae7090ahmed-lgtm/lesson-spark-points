import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { QuizRunner } from "@/components/game/QuizRunner";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import settings from "@/data/settings.json";
import type { ActivityState } from "@/lib/activity-types";
import {
  getActivityState,
  getLeaderboard,
  showOnLeaderboard,
  submitContest,
} from "@/lib/activity.functions";
import type { ContestKind, ContestReply } from "@/lib/activity.server";
import { allQuestions, dailyIds, weeklyIds, seededPick, type FlatQuestion } from "@/lib/contest";
import { openStudentHome } from "@/lib/student.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/contest")({
  loader: async () => {
    const [home, state, board] = await Promise.all([
      openStudentHome(),
      getActivityState(),
      getLeaderboard(),
    ]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state, board };
  },
  head: () => ({
    meta: [{ title: "المسابقات — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: ContestPage,
});

const byId = (ids: string[]): FlatQuestion[] =>
  ids
    .map((id) => allQuestions.find((q) => q.id === id))
    .filter((q): q is FlatQuestion => q !== undefined);

function ContestPage() {
  const { home, state: first, board } = Route.useLoaderData();
  const submit = useServerFn(submitContest);
  const toggleBoard = useServerFn(showOnLeaderboard);
  const [state, setState] = useState<ActivityState>(first);
  const [kind, setKind] = useState<ContestKind | null>(null);
  const [questions, setQuestions] = useState<FlatQuestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ContestReply | null>(null);
  const [hidden, setHidden] = useState(board?.hidden ?? false);
  const [message, setMessage] = useState("اختار مسابقة. كل واحدة بتدي نقاط! 🏆");

  const start = (k: ContestKind) => {
    const list =
      k === "daily"
        ? byId(dailyIds(state.today))
        : k === "weekly"
          ? byId(weeklyIds(state.today))
          : seededPick(`quick:${Date.now()}`, allQuestions, settings.contest.quickCount);
    setQuestions(list);
    setResult(null);
    setKind(k);
    setMessage(
      k === "daily"
        ? "تحدي النهاردة: 3 أسئلة."
        : k === "weekly"
          ? "مسابقة الأسبوع: فرصة واحدة بس!"
          : "مسابقة سريعة بعداد وقت!",
    );
  };

  const finish = async (picks: { id: string; pick: number }[]) => {
    if (!kind) return;
    setBusy(true);
    try {
      const res = await submit({ data: { kind, picks } });
      if (!res.ok) {
        setMessage(res.error);
        return;
      }
      setState(res.state);
      setResult(res.reply);
      setMessage(
        res.reply.awarded > 0 ? `+${res.reply.awarded} نقطة! 🎉` : res.reply.note || "خلصت.",
      );
    } catch {
      setMessage("حصلت مشكلة في الحفظ. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  };

  const flip = async () => {
    const res = await toggleBoard({ data: { visible: hidden } });
    if (res.ok) {
      setHidden(!hidden);
      setMessage(res.reply.text);
    }
  };

  const modes: { kind: ContestKind; title: string; text: string; locked: string | null }[] = [
    {
      kind: "daily",
      title: "تحدي النهاردة",
      text: `${settings.contest.dailyCount} أسئلة. لو جاوبت ${settings.contest.dailyPass} صح، تاخد ${settings.points.dailyChallenge} نقطة.`,
      locked: state.dailyDone ? "خدت جايزة النهاردة ✅" : null,
    },
    {
      kind: "quick",
      title: "مسابقة سريعة",
      text: `${settings.contest.quickCount} أسئلة، ${settings.contest.secondsPerQuestion} ثانية للسؤال، ${settings.contest.quickPerCorrect} نقط للصح. فاضل ${state.contestPlaysLeft} النهاردة.`,
      locked: null,
    },
    {
      kind: "weekly",
      title: "مسابقة الأسبوع",
      text: `${settings.contest.weeklyCount} أسئلة وفرصة واحدة في الأسبوع. ${settings.contest.weeklyPerCorrect} نقط للصح، وبونص ${settings.contest.weeklyBonus} لو جبت ${settings.contest.weeklyBonusAt} صح.`,
      locked: state.weeklyDone ? "لعبتها الأسبوع ده ✅" : null,
    },
  ];

  return (
    <ActivityShell
      title="المسابقات"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      {!kind && (
        <ul className="space-y-3" aria-label="المسابقات">
          {modes.map((m) => (
            <li key={m.kind}>
              <button
                type="button"
                disabled={m.locked !== null}
                onClick={() => start(m.kind)}
                className={cn(
                  "glass hover:glow-soft w-full space-y-1 rounded-2xl p-4 text-start disabled:opacity-60",
                )}
              >
                <span className="block text-lg font-black">{m.title}</span>
                <span className="block text-sm text-muted-foreground">{m.text}</span>
                {m.locked && <span className="block font-bold text-success">{m.locked}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {kind && !result && (
        <QuizRunner
          questions={questions}
          {...(kind === "daily" ? {} : { seconds: settings.contest.secondsPerQuestion })}
          busy={busy}
          doneLabel="شوف نتيجتك"
          onDone={(picks) => void finish(picks)}
        />
      )}

      {kind && result && (
        <section
          className="glass glow-soft animate-pop space-y-3 rounded-3xl p-6 text-center"
          aria-labelledby="c-res"
        >
          <h2 id="c-res" className="text-2xl font-black">
            نتيجتك
          </h2>
          <p className="text-lg">
            جاوبت {result.correct} من {result.total} صح
          </p>
          <p className="text-xl font-black text-points">
            {result.awarded > 0 ? `+${result.awarded} نقطة` : "مفيش نقاط جديدة"}
          </p>
          {result.note && <p role="status">{result.note}</p>}
          <button
            type="button"
            onClick={() => setKind(null)}
            className="btn-neon h-12 rounded-full px-6 font-black"
          >
            رجوع للمسابقات
          </button>
        </section>
      )}

      {!kind && board && (
        <section className="space-y-3" aria-labelledby="board-title">
          <h2 id="board-title" className="text-lg font-black">
            لوحة الشرف (فصلك)
          </h2>
          <ol className="space-y-2">
            {board.rows.map((r, i) => (
              <li
                key={`${r.nickname}-${i}`}
                className={cn(
                  "glass flex items-center gap-3 rounded-2xl p-3",
                  r.me && "border-2 border-primary",
                )}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary font-black text-primary-foreground">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}</span>
                <span className="font-black tabular-nums text-points">{r.points}</span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => void flip()}
            className="glass h-11 rounded-full px-5 font-bold"
          >
            {hidden ? "اظهر اسمي في اللوحة" : "اخفي اسمي من اللوحة"}
          </button>
        </section>
      )}
    </ActivityShell>
  );
}
