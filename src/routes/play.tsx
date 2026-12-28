import {
  createFileRoute,
  redirect,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Gift } from "lucide-react";
import { useRef, useState } from "react";
import { ActivityGrid, type Activity } from "@/components/game/ActivityGrid";
import { DailyAndBadges } from "@/components/game/DailyAndBadges";
import { GhaymaSays } from "@/components/game/Ghayma";
import { LessonList } from "@/components/game/LessonList";
import { LevelCard } from "@/components/game/LevelCard";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { TopBar } from "@/components/game/TopBar";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import { getActivityState } from "@/lib/activity.functions";
import { useSound } from "@/lib/sound";
import { markMessagesSeen, openStudentHome, signOutStudent } from "@/lib/student.functions";

export const Route = createFileRoute("/play")({
  loader: async () => {
    const [home, activity] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home) throw redirect({ to: "/" });
    return { ...home, dailyDone: activity?.dailyDone ?? false };
  },
  head: () => ({
    meta: [
      { title: "رحلتي — رحلة الغلاف" },
      { name: "description", content: "دروسك ونقاطك وأنشطتك في رحلة الغلاف." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "رحلتي — رحلة الغلاف" },
      { property: "og:description", content: "دروسك ونقاطك وأنشطتك في رحلة الغلاف." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: Play,
});

function Play() {
  const student = Route.useLoaderData();
  const router = useRouter();
  const navigate = useNavigate();
  const sound = useSound();
  const logout = useServerFn(signOutStudent);
  const seen = useServerFn(markMessagesSeen);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    student.messages.length > 0
      ? `أهلاً يا ${student.nickname}! عندك حاجة جديدة من معلمك 🎁`
      : `أهلاً يا ${student.nickname}! جاهز نكمل رحلتنا في الغلاف الجوي؟`,
  );
  const ghaymaRef = useRef<HTMLElement>(null);

  const say = (text: string) => {
    sound.click();
    setMessage(text);
    // On phones the helper can be off-screen: bring her reply into view.
    ghaymaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onLogout = async () => {
    await logout();
    await navigate({ to: "/" });
  };

  const dismissMessages = async () => {
    setBusy(true);
    try {
      await seen();
      await router.invalidate();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 pb-16">
      <SpaceBackground theme={student.theme} />
      <TopBar
        points={student.points}
        streakDays={student.streakDays}
        muted={sound.muted}
        onToggleSound={sound.toggle}
      />
      <main className="mt-2 space-y-6">
        <h1 className="sr-only">رحلة الغلاف — الشاشة الرئيسية</h1>
        <GhaymaSays message={message} anchorRef={ghaymaRef} />

        {student.messages.length > 0 && (
          <section
            aria-labelledby="teacher-msgs"
            className="glass glow-soft animate-pop rounded-3xl p-5"
            style={{ "--tone": "var(--warm)" } as React.CSSProperties}
          >
            <h2 id="teacher-msgs" className="flex items-center gap-2 text-lg font-black">
              <Gift className="h-5 w-5 text-warm" aria-hidden />
              من معلمك
            </h2>
            <ul className="mt-3 space-y-2">
              {student.messages.map((m) => (
                <li key={m.id} className="rounded-2xl bg-warm/10 p-3 leading-relaxed">
                  {m.points !== 0 && (
                    <p className="font-black">
                      {m.kind === "adjust"
                        ? `معلمك عدّل نقاطك (${m.points > 0 ? "+" : ""}${m.points})`
                        : `جايزة: +${m.points} نقطة`}
                    </p>
                  )}
                  {m.badgeName && <p className="font-black">شارة خاصة: {m.badgeName}</p>}
                  {m.message && <p>{m.message}</p>}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => void dismissMessages()}
              disabled={busy}
              className="btn-neon mt-4 h-12 rounded-full px-6 font-black disabled:opacity-60"
            >
              تمام، شكراً!
            </button>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div className="space-y-3">
            <LevelCard
              points={student.points}
              nickname={student.nickname}
              className={student.className}
              onLogout={() => void onLogout()}
            />
            <DailyAndBadges
              dailyDone={student.dailyDone}
              hints={student.hints}
              earnedBadges={student.badges}
              onDaily={() => {
                sound.click();
                void navigate({ to: "/contest" });
              }}
            />
          </div>
          <div className="space-y-6">
            <LessonList
              progress={student.lessonProgress}
              overrides={student.lessonOverrides}
              onOpen={(lessonId) => {
                sound.click();
                void navigate({ to: "/lesson/$lessonId", params: { lessonId } });
              }}
            />
            <ActivityGrid
              onPick={(a: Activity) => {
                const pages: Record<
                  string,
                  "/wheel" | "/treasure" | "/puzzle" | "/lab" | "/contest" | "/review" | "/shop"
                > = {
                  contest: "/contest",
                  review: "/review",
                  shop: "/shop",
                  wheel: "/wheel",
                  treasure: "/treasure",
                  puzzle: "/puzzle",
                  lab: "/lab",
                };
                const to = pages[a.id];
                if (to) {
                  sound.click();
                  void navigate({ to });
                } else {
                  say(`${a.title}: ${a.description} هيتفتح قريب!`);
                }
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
