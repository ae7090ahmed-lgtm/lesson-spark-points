import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { QuizRunner } from "@/components/game/QuizRunner";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import content from "@/data/content.json";
import settings from "@/data/settings.json";
import type { ActivityState } from "@/lib/activity-types";
import { getActivityState, submitReview } from "@/lib/activity.functions";
import type { ReviewReply } from "@/lib/activity.server";
import { allQuestions, type FlatQuestion } from "@/lib/contest";
import { openStudentHome } from "@/lib/student.functions";

export const Route = createFileRoute("/review")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "المراجعة — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: ReviewPage,
});

function ReviewPage() {
  const { home, state: first } = Route.useLoaderData();
  const submit = useServerFn(submitReview);
  const [state, setState] = useState<ActivityState>(first);
  const [mode, setMode] = useState<"menu" | "quiz" | "result" | "exam">("menu");
  const [questions, setQuestions] = useState<FlatQuestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewReply | null>(null);
  const [message, setMessage] = useState(
    first.wrongIds.length > 0
      ? `عندك ${first.wrongIds.length} سؤال غلطت فيهم. نراجعهم؟`
      : "مفيش أسئلة محتاجة مراجعة دلوقتي. برافو! 👏",
  );

  const startReview = () => {
    const list = allQuestions.filter((q) => state.wrongIds.includes(q.id)).slice(0, 10);
    setQuestions(list);
    setMode("quiz");
  };

  const finish = async (picks: { id: string; pick: number }[]) => {
    setBusy(true);
    try {
      const res = await submit({ data: { picks } });
      if (!res.ok) {
        setMessage(res.error);
        setMode("menu");
        return;
      }
      setState(res.state);
      setResult(res.reply);
      setMode("result");
      setMessage(res.reply.cleared > 0 ? "حلو! ثبّتّ معلومات جديدة. 💪" : "كمّل مراجعة وهتثبت.");
    } catch {
      setMessage("حصلت مشكلة في الحفظ. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActivityShell
      title="المراجعة"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      {mode === "menu" && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={state.wrongIds.length === 0}
            onClick={startReview}
            className="glass hover:glow-soft w-full space-y-1 rounded-2xl p-4 text-start disabled:opacity-60"
          >
            <span className="block text-lg font-black">مراجعة ذكية ({state.wrongIds.length})</span>
            <span className="block text-sm text-muted-foreground">
              الأسئلة اللي غلطت فيها قبل كده. كل سؤال تجاوبه صح أول مرة بيدي{" "}
              {settings.contest.reviewPoints} نقط.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMode("exam")}
            className="glass hover:glow-soft w-full space-y-1 rounded-2xl p-4 text-start"
          >
            <span className="block text-lg font-black">مراجعة قبل الامتحان</span>
            <span className="block text-sm text-muted-foreground">
              أهم نقط كل درس في صفحة واحدة.
            </span>
          </button>
        </div>
      )}

      {mode === "quiz" && (
        <QuizRunner
          questions={questions}
          busy={busy}
          doneLabel="خلّصت المراجعة"
          onDone={(p) => void finish(p)}
        />
      )}

      {mode === "result" && result && (
        <section className="glass glow-soft animate-pop space-y-3 rounded-3xl p-6 text-center">
          <p className="text-lg">ثبّتّ {result.cleared} سؤال</p>
          <p className="text-xl font-black text-points">
            {result.awarded > 0 ? `+${result.awarded} نقطة` : "مفيش نقاط جديدة"}
          </p>
          <button
            type="button"
            onClick={() => setMode("menu")}
            className="btn-neon h-12 rounded-full px-6 font-black"
          >
            رجوع
          </button>
        </section>
      )}

      {mode === "exam" && (
        <section className="space-y-5" aria-label="مراجعة قبل الامتحان">
          {content.units[0]?.lessons.map((lesson) => (
            <div key={lesson.id} className="glass space-y-2 rounded-2xl p-4">
              <h2 className="text-lg font-black">{lesson.title}</h2>
              <ul className="list-disc space-y-2 ps-5 leading-relaxed">
                {lesson.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setMode("menu")}
            className="glass h-12 rounded-full px-6 font-black"
          >
            رجوع
          </button>
        </section>
      )}
    </ActivityShell>
  );
}
