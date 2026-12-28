import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Gem, Star } from "lucide-react";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import type { ActivityState } from "@/lib/activity-types";
import { getActivityState, openTreasure } from "@/lib/activity.functions";
import type { ChestReply } from "@/lib/activity.server";
import { openStudentHome } from "@/lib/student.functions";

export const Route = createFileRoute("/treasure")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "كنز المعلومات — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: TreasurePage,
});

function TreasurePage() {
  const { home, state: first } = Route.useLoaderData();
  const open = useServerFn(openTreasure);
  const [state, setState] = useState<ActivityState>(first);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<ChestReply | null>(null);
  const [message, setMessage] = useState(
    first.chestsAvailable > 0
      ? `عندك ${first.chestsAvailable} صندوق جاهز! افتحه. 🎁`
      : "كل 3 إجابات صح في الدروس بتكسّبك صندوق كنز. جاوب أسئلة أكتر!",
  );

  const onOpen = async () => {
    if (busy || state.chestsAvailable < 1) return;
    setBusy(true);
    try {
      const result = await open();
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setFound(result.reply);
      setState(result.state);
      setMessage("لقيت كنز! اقرا المعلومة. ✨");
    } catch {
      setMessage("حصلت مشكلة. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActivityShell
      title="كنز المعلومات"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      <section
        className="glass glow-soft space-y-5 rounded-3xl p-6 text-center"
        aria-labelledby="chest-title"
      >
        <h2 id="chest-title" className="sr-only">
          الصناديق
        </h2>
        <Gem className="mx-auto h-20 w-20 text-points animate-floaty" aria-hidden />
        <p className="text-lg">
          صناديق جاهزة: <strong className="text-2xl tabular-nums">{state.chestsAvailable}</strong>
        </p>
        <p className="text-sm text-muted-foreground">إجمالي اللي كسبته: {state.chestsEarned}</p>
        <button
          type="button"
          onClick={() => void onOpen()}
          disabled={busy || state.chestsAvailable < 1}
          className="btn-neon h-14 w-full max-w-sm rounded-full text-lg font-black disabled:opacity-50"
        >
          {busy ? "بيتفتح..." : "افتح صندوق"}
        </button>
        {found && (
          <div
            role="status"
            className="animate-pop space-y-2 rounded-2xl bg-points/10 p-4 text-start"
          >
            <p className="flex items-center gap-2 font-black text-points">
              <Star className="h-5 w-5 fill-current" aria-hidden />+{found.points} نقطة
            </p>
            <p className="leading-relaxed">💡 {found.gem}</p>
          </div>
        )}
      </section>
    </ActivityShell>
  );
}
