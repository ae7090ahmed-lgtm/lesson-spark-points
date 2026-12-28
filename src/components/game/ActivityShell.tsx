import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { GhaymaSays } from "@/components/game/Ghayma";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { TopBar } from "@/components/game/TopBar";
import { useSound } from "@/lib/sound";

interface Props {
  title: string;
  points: number;
  streakDays: number;
  message: string;
  /** Shop item id of the background the student wears. */
  theme: string | null;
  children: ReactNode;
}

/** Common frame for the activity pages: top bar, back link, title and Ghayma. */
export function ActivityShell({ title, points, streakDays, message, theme, children }: Props) {
  const sound = useSound();
  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16">
      <SpaceBackground theme={theme} />
      <TopBar
        points={points}
        streakDays={streakDays}
        muted={sound.muted}
        onToggleSound={sound.toggle}
      />
      <main className="mt-2 space-y-5">
        <Link
          to="/play"
          className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 font-bold"
        >
          <ArrowRight className="h-4 w-4" aria-hidden />
          رجوع للرئيسية
        </Link>
        <h1 className="text-2xl font-black leading-snug">{title}</h1>
        <GhaymaSays message={message} />
        {children}
      </main>
    </div>
  );
}
