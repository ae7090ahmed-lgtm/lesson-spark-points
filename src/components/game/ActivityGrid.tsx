import {
  BrainCircuit,
  FerrisWheel,
  FlaskConical,
  Gem,
  Puzzle,
  ShoppingBag,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import activities from "@/data/activities.json";

const ICONS: Record<string, LucideIcon> = {
  wheel: FerrisWheel,
  treasure: Gem,
  puzzle: Puzzle,
  lab: FlaskConical,
  contest: Trophy,
  review: BrainCircuit,
  shop: ShoppingBag,
};

export type Activity = (typeof activities)[number];

export function ActivityGrid({ onPick }: { onPick: (activity: Activity) => void }) {
  return (
    <section aria-labelledby="activities-title">
      <h2 id="activities-title" className="mb-3 text-xl font-black">
        الأنشطة
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {activities.map((a, i) => {
          const Icon = ICONS[a.icon] ?? Puzzle;
          return (
            <li
              key={a.id}
              className={i === activities.length - 1 && activities.length % 2 === 1 ? "col-span-full animate-rise" : "animate-rise"} style={{ animationDelay: `${i * 60}ms` }}>
              <button
                type="button"
                onClick={() => onPick(a)}
                className="glass group flex h-full min-h-32 w-full flex-col items-start gap-2 rounded-2xl p-4 text-right transition duration-200 hover:-translate-y-1 hover:glow-soft focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.98]"
                style={{ "--tone": `var(--${a.tone})` } as React.CSSProperties}
              >
                <span
                  className="glow-soft grid h-12 w-12 place-items-center rounded-2xl"
                  style={{ backgroundColor: `color-mix(in oklab, var(--${a.tone}) 22%, transparent)` }}
                >
                  <Icon className="h-6 w-6" style={{ color: `var(--${a.tone})` }} aria-hidden />
                </span>
                <span className="text-lg font-black">{a.title}</span>
                <span className="text-sm leading-relaxed text-muted-foreground">{a.description}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
