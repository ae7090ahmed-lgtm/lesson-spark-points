import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ActivityGrid, type Activity } from "@/components/game/ActivityGrid";
import { DailyAndBadges } from "@/components/game/DailyAndBadges";
import { GhaymaSays } from "@/components/game/Ghayma";
import { LessonList } from "@/components/game/LessonList";
import { LevelCard } from "@/components/game/LevelCard";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { TopBar } from "@/components/game/TopBar";
import student from "@/data/demo-student.json";
import { useSound } from "@/lib/sound";

const TITLE = "رحلة الغلاف — العب واتعلم وحدة الغلاف الجوي";
const DESCRIPTION =
  "لعبة تعليمية لطلاب أولى ثانوي: جاوب أسئلة الغلاف الجوي، اجمع نقاط، واطلع من طبقة لطبقة مع غيمة.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const sound = useSound();
  const [message, setMessage] = useState(
    `أهلاً يا ${student.nickname}! جاهز نكمل رحلتنا في الغلاف الجوي؟`,
  );

  const ghaymaRef = useRef<HTMLElement>(null);

  const say = (text: string) => {
    sound.click();
    setMessage(text);
    // On phones the helper can be off-screen: bring her reply into view.
    ghaymaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 pb-16">
      <SpaceBackground />
      <TopBar
        points={student.points}
        streakDays={student.streakDays}
        muted={sound.muted}
        onToggleSound={sound.toggle}
      />
      <main className="mt-2 space-y-6">
        <h1 className="sr-only">رحلة الغلاف — الشاشة الرئيسية</h1>
        <GhaymaSays message={message} anchorRef={ghaymaRef} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div className="space-y-3">
            <LevelCard points={student.points} nickname={student.nickname} />
            <DailyAndBadges
              dailyDone={student.dailyChallengeDone}
              hints={student.hints}
              earnedBadges={student.badges}
              onDaily={() => say("التحدي اليومي هيتفتح مع أول درس. استناني!")}
            />
          </div>
          <div className="space-y-6">
            <LessonList
              progress={student.lessonProgress}
              onOpen={(title) => say(`درس "${title}" بيتجهز دلوقتي وهيتفتح قريب.`)}
            />
            <ActivityGrid
              onPick={(a: Activity) => say(`${a.title}: ${a.description} هيتفتح قريب!`)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
