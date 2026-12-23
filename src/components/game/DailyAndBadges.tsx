import { Award, CalendarCheck, Lightbulb } from "lucide-react";
import badges from "@/data/badges.json";
import settings from "@/data/settings.json";

interface Props {
  dailyDone: boolean;
  hints: number;
  earnedBadges: string[];
  onDaily: () => void;
}

export function DailyAndBadges({ dailyDone, hints, earnedBadges, onDaily }: Props) {
  return (
    <div className="space-y-3">
      <section
        aria-labelledby="daily-title"
        className="glass glow-soft animate-rise rounded-3xl p-5"
        style={{ "--tone": "var(--warm)" } as React.CSSProperties}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <h2 id="daily-title" className="flex items-center gap-2 text-lg font-black">
              <CalendarCheck className="h-5 w-5 shrink-0 text-warm" aria-hidden />
              التحدي اليومي
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {dailyDone
                ? "خلصت تحدي النهارده، ارجع بكرة!"
                : `تحدي جديد كل يوم ومكافأته ${settings.points.dailyChallenge} نقطة ولفة زيادة في العجلة.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onDaily}
            disabled={dailyDone}
            className="btn-neon h-12 shrink-0 rounded-full px-5 font-black disabled:opacity-50"
          >
            يلا بينا
          </button>
        </div>
      </section>

      <section aria-labelledby="badges-title" className="glass animate-rise rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="badges-title" className="text-lg font-black">
            شاراتي
          </h2>
          <span className="flex items-center gap-1.5 text-sm font-bold">
            <Lightbulb className="h-4 w-4 text-warm" aria-hidden />
            {hints} تلميح
          </span>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {badges.map((b) => {
            const earned = earnedBadges.includes(b.id);
            return (
              <li
                key={b.id}
                className={
                  earned
                    ? "flex items-center gap-1.5 rounded-full border border-warm/60 bg-warm/15 px-3 py-1.5 text-sm font-bold"
                    : "flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-bold text-muted-foreground opacity-70"
                }
              >
                <Award className={earned ? "h-4 w-4 text-warm" : "h-4 w-4"} aria-hidden />
                {b.name}
                {!earned && <span className="sr-only">(لسه ما اتفتحتش)</span>}
              </li>
            );
          })}
          {/* Special badges a teacher gave by name */}
          {earnedBadges
            .filter((name) => !badges.some((b) => b.id === name))
            .map((name) => (
              <li
                key={name}
                className="flex items-center gap-1.5 rounded-full border border-warm/60 bg-warm/15 px-3 py-1.5 text-sm font-bold"
              >
                <Award className="h-4 w-4 text-warm" aria-hidden />
                {name}
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
