import {
  createFileRoute,
  notFound,
  redirect,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, Lightbulb, Star, X } from "lucide-react";
import { useRef, useState } from "react";
import { GhaymaSays } from "@/components/game/Ghayma";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { TopBar } from "@/components/game/TopBar";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import content from "@/data/content.json";
import settings from "@/data/settings.json";
import { type Attempt } from "@/lib/lesson-scoring";
import { isLessonUnlocked } from "@/lib/levels";
import { useSound } from "@/lib/sound";
import { consumeHint } from "@/lib/activity.functions";
import { openStudentHome, submitLesson } from "@/lib/student.functions";
import type { LessonResult } from "@/lib/student.server";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lesson/$lessonId")({
  loader: async ({ params }) => {
    const home = await openStudentHome();
    if (!home) throw redirect({ to: "/" });
    const unit = content.units[0];
    const lesson = unit?.lessons.find((l) => l.id === params.lessonId);
    if (!unit || !lesson || lesson.questions.length === 0) throw notFound();
    const ids = unit.lessons.map((l) => l.id);
    if (
      !isLessonUnlocked(
        ids,
        lesson.id,
        home.lessonProgress,
        settings.passPercent,
        home.lessonOverrides,
      )
    ) {
      throw redirect({ to: "/play" });
    }
    return { home, lessonId: lesson.id };
  },
  head: () => ({
    meta: [{ title: "درس — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: LessonPage,
});

type Phase = "learn" | "quiz" | "result";
/** answering: first try. hint: first pick was wrong, one more try. revealed: question is finished. */
type Step = "answering" | "hint" | "revealed";

function shuffledIndexes(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as number;
    a[i] = a[j] as number;
    a[j] = tmp;
  }
  return a;
}

const PRAISE = ["برافو عليك! 🎉", "ممتاز! كمّل كده.", "إجابة صح! 👏", "شاطر جداً!"];

function LessonPage() {
  const { home, lessonId } = Route.useLoaderData();
  const router = useRouter();
  const navigate = useNavigate();
  const sound = useSound();
  const send = useServerFn(submitLesson);
  const spendHint = useServerFn(consumeHint);
  const ghaymaRef = useRef<HTMLElement>(null);

  const unit = content.units[0];
  const lesson = unit?.lessons.find((l) => l.id === lessonId);
  const questions = lesson?.questions ?? [];

  const [phase, setPhase] = useState<Phase>("learn");
  const [qIndex, setQIndex] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [step, setStep] = useState<Step>("answering");
  const [firstPick, setFirstPick] = useState<number | null>(null);
  const [lastPick, setLastPick] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [message, setMessage] = useState(
    `أهلاً يا ${home.nickname}! اقرا الشرح الأول، وبعدين ابدأ الأسئلة.`,
  );
  const [saving, setSaving] = useState(false);
  const [hintsLeft, setHintsLeft] = useState<number>(home.hints);
  const [hidden, setHidden] = useState<number[]>([]);
  const [shared, setShared] = useState("");
  const [result, setResult] = useState<LessonResult | null>(null);

  if (!lesson) return <RouteMissing />;
  const question = questions[qIndex];

  const say = (text: string) => {
    setMessage(text);
    ghaymaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const startQuiz = () => {
    sound.click();
    const first = questions[0];
    if (!first) return;
    setHidden([]);
    setOrder(shuffledIndexes(first.options.length));
    setQIndex(0);
    setStep("answering");
    setFirstPick(null);
    setLastPick(null);
    setAttempts([]);
    setResult(null);
    setPhase("quiz");
    say("جاهز؟ اختار الإجابة الصح. لو غلطت هديك تلميح وفرصة تانية.");
  };

  const finish = async (all: Attempt[]) => {
    setPhase("result");
    setSaving(true);
    setResult(null);
    try {
      setResult(await send({ data: { lessonId, attempts: all } }));
    } catch {
      setResult({ ok: false, error: "حصلت مشكلة في الحفظ. جرّب تاني." });
    } finally {
      setSaving(false);
    }
  };

  const choose = (option: number) => {
    if (!question || step === "revealed") return;
    const right = option === question.answer;
    if (step === "answering") {
      if (right) {
        sound.click();
        setLastPick(option);
        setAttempts([...attempts, { first: option, second: null }]);
        setStep("revealed");
        say(PRAISE[qIndex % PRAISE.length] as string);
      } else {
        setFirstPick(option);
        setStep("hint");
        say(`مش دي! 💡 تلميح: ${question.hint} جرّب تاني.`);
      }
      return;
    }
    // second (last) try
    setLastPick(option);
    setAttempts([...attempts, { first: firstPick ?? 0, second: option }]);
    setStep("revealed");
    say(right ? "حلو! جت من المحاولة التانية. 👍" : "ولا يهمك، شوف الإجابة الصح وافهم السبب.");
  };

  const spendOneHint = async () => {
    if (!question || hintsLeft < 1 || hidden.length > 0) return;
    try {
      const res = await spendHint();
      if (!res.ok) {
        say(res.error);
        return;
      }
      const wrong = shuffledIndexes(question.options.length).filter((i) => i !== question.answer);
      setHidden(wrong.slice(0, 2));
      setHintsLeft(res.state.hints);
      say("شلت لك إجابتين غلط. اختار من اللي فاضل!");
    } catch {
      say("حصلت مشكلة. جرّب تاني.");
    }
  };

  const share = async (percent: number) => {
    const text = `خلصت درس "${lesson.title}" بنسبة ${percent}% في تطبيق رحلة الغلاف! 🚀`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setShared("اتنسخ الكلام، الزقه في أي مكان.");
      }
    } catch {
      /* the person closed the share sheet */
    }
  };

  const next = () => {
    sound.click();
    if (qIndex + 1 >= questions.length) {
      void finish(attempts);
      return;
    }
    const nextQuestion = questions[qIndex + 1];
    if (!nextQuestion) return;
    setQIndex(qIndex + 1);
    setHidden([]);
    setOrder(shuffledIndexes(nextQuestion.options.length));
    setStep("answering");
    setFirstPick(null);
    setLastPick(null);
    say("السؤال اللي بعده. ركّز!");
  };

  const goHome = async () => {
    await router.invalidate();
    await navigate({ to: "/play" });
  };

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16">
      <SpaceBackground theme={home.theme} />
      <TopBar
        points={result?.ok ? result.points : home.points}
        streakDays={home.streakDays}
        muted={sound.muted}
        onToggleSound={sound.toggle}
      />
      <main className="mt-2 space-y-5">
        <button
          type="button"
          onClick={() => void goHome()}
          className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 font-bold"
        >
          <ArrowRight className="h-4 w-4" aria-hidden />
          رجوع للرئيسية
        </button>
        <h1 className="text-2xl font-black leading-snug">{lesson.title}</h1>
        <GhaymaSays message={message} anchorRef={ghaymaRef} />

        {phase === "learn" && (
          <section aria-labelledby="learn-title" className="space-y-3">
            <h2 id="learn-title" className="text-lg font-black">
              الشرح المبسط
            </h2>
            <ol className="space-y-3">
              {lesson.points.map((point, i) => (
                <li
                  key={i}
                  className="glass animate-rise flex gap-3 rounded-2xl p-4 leading-relaxed"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-black text-primary-foreground">
                    {i + 1}
                  </span>
                  <p className="min-w-0">{point}</p>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={startQuiz}
              className="btn-neon h-14 w-full rounded-full text-lg font-black"
            >
              ابدأ الأسئلة ({questions.length})
            </button>
          </section>
        )}

        {phase === "quiz" && question && (
          <section aria-labelledby="q-title" className="space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="تقدم الأسئلة"
                aria-valuenow={qIndex + 1}
                aria-valuemin={1}
                aria-valuemax={questions.length}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${((qIndex + (step === "revealed" ? 1 : 0)) / questions.length) * 100}%`,
                  }}
                />
              </div>
              <span className="text-sm font-bold tabular-nums">
                {qIndex + 1} / {questions.length}
              </span>
            </div>

            <h2 id="q-title" className="glass rounded-2xl p-4 text-lg font-black leading-relaxed">
              {question.text}
            </h2>

            {step === "answering" && hintsLeft > 0 && hidden.length === 0 && (
              <button
                type="button"
                onClick={() => void spendOneHint()}
                className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 font-bold"
              >
                <Lightbulb className="h-4 w-4 text-warm" aria-hidden />
                استخدم تلميح ({hintsLeft}): يشيل إجابتين غلط
              </button>
            )}

            <ul className="space-y-3">
              {order
                .filter((optionIndex) => !hidden.includes(optionIndex))
                .map((optionIndex) => {
                  const isRight = optionIndex === question.answer;
                  const wasFirstWrong = step === "hint" && optionIndex === firstPick;
                  const showRight = step === "revealed" && isRight;
                  const showWrong =
                    step === "revealed" &&
                    !isRight &&
                    (optionIndex === lastPick || optionIndex === firstPick);
                  return (
                    <li key={optionIndex}>
                      <button
                        type="button"
                        onClick={() => choose(optionIndex)}
                        disabled={step === "revealed" || wasFirstWrong}
                        className={cn(
                          "glass flex min-h-14 w-full items-center gap-3 rounded-2xl p-4 text-start font-bold leading-relaxed transition",
                          step !== "revealed" && !wasFirstWrong && "hover:glow-soft",
                          showRight && "border-2 border-success bg-success/15",
                          (showWrong || wasFirstWrong) &&
                            "border-2 border-destructive bg-destructive/15",
                          step === "revealed" && !showRight && !showWrong && "opacity-60",
                        )}
                      >
                        <span className="min-w-0 flex-1">{question.options[optionIndex]}</span>
                        {showRight && (
                          <Check className="h-5 w-5 shrink-0 text-success" aria-label="إجابة صح" />
                        )}
                        {(showWrong || wasFirstWrong) && (
                          <X className="h-5 w-5 shrink-0 text-destructive" aria-label="إجابة غلط" />
                        )}
                      </button>
                    </li>
                  );
                })}
            </ul>

            {step === "hint" && (
              <p
                className="glass flex items-start gap-2 rounded-2xl p-4 leading-relaxed"
                role="status"
              >
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-warm" aria-hidden />
                <span>
                  <strong>تلميح:</strong> {question.hint}
                </span>
              </p>
            )}

            {step === "revealed" && (
              <div className="space-y-3">
                <p className="glass rounded-2xl p-4 leading-relaxed" role="status">
                  <strong>التفسير:</strong> {question.explanation}
                </p>
                <button
                  type="button"
                  onClick={next}
                  className="btn-neon h-14 w-full rounded-full text-lg font-black"
                >
                  {qIndex + 1 >= questions.length ? "شوف نتيجتك" : "السؤال اللي بعده"}
                </button>
              </div>
            )}
          </section>
        )}

        {phase === "result" && (
          <section
            aria-labelledby="result-title"
            className="glass glow-soft animate-pop space-y-4 rounded-3xl p-6 text-center"
          >
            <h2 id="result-title" className="text-2xl font-black">
              نتيجتك
            </h2>
            {saving && <p role="status">بنحفظ نتيجتك...</p>}
            {result && !result.ok && (
              <div className="space-y-3">
                <p role="alert" className="font-bold text-destructive">
                  {result.error}
                </p>
                <button
                  type="button"
                  onClick={() => void finish(attempts)}
                  className="btn-neon h-12 rounded-full px-6 font-black"
                >
                  احفظ تاني
                </button>
              </div>
            )}
            {result?.ok && (
              <div className="space-y-3">
                <p className="text-5xl font-black tabular-nums">{result.percent}%</p>
                <p className="text-lg">
                  جاوبت {result.correct} من {result.total} صح
                </p>
                <p className="flex items-center justify-center gap-2 text-xl font-black text-points">
                  <Star className="h-6 w-6 fill-current" aria-hidden />
                  {result.awarded > 0
                    ? `+${result.awarded} نقطة جديدة`
                    : "مفيش نقاط جديدة المرة دي"}
                </p>
                <p className="leading-relaxed">
                  {result.passed
                    ? "عدّيت الدرس! الدرس اللي بعده اتفتح. 🎉"
                    : `محتاج ${settings.passPercent}% علشان الدرس اللي بعده يتفتح. جرّب تاني!`}
                </p>
                {result.badge && (
                  <p className="animate-pop rounded-2xl bg-points/10 p-3 font-black text-points">
                    🏅 كسبت شارة جديدة: {result.badge}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void share(result.percent)}
                  className="glass h-11 rounded-full px-5 font-bold"
                >
                  شارك نتيجتك
                </button>
                {shared && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {shared}
                  </p>
                )}
              </div>
            )}
            {!saving && (
              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={startQuiz}
                  className="glass h-12 rounded-full px-6 font-black"
                >
                  أعيد الأسئلة
                </button>
                <button
                  type="button"
                  onClick={() => void goHome()}
                  className="btn-neon h-12 rounded-full px-6 font-black"
                >
                  الرئيسية
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
