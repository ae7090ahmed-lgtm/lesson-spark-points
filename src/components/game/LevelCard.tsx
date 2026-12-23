import { LogOut } from "lucide-react";
import settings from "@/data/settings.json";
import { getLevelInfo } from "@/lib/levels";
import { cn } from "@/lib/utils";

interface Props {
  points: number;
  nickname: string;
  className: string;
  onLogout: () => void;
}

export function LevelCard({ points, nickname, className, onLogout }: Props) {
  const info = getLevelInfo(points);
  const topDown = [...settings.levels].reverse();

  return (
    <section
      aria-labelledby="level-title"
      className="glass glow-soft animate-rise overflow-hidden rounded-3xl"
      style={{ "--tone": `var(--layer-${info.current.id})` } as React.CSSProperties}
    >
      <div className="p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className="truncate text-sm text-muted-foreground">
            {nickname} · {className}
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-border px-3 text-sm font-bold hover:bg-accent"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            خروج
          </button>
        </div>
        <h2 id="level-title" className="text-2xl font-black">
          {info.current.title}
        </h2>
        <p className="mt-1">
          أنت دلوقتي في طبقة <strong>{info.current.name}</strong>
        </p>
        <div
          className="mt-4 h-3 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="التقدم للمستوى التالي"
          aria-valuenow={info.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${info.percent}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {info.next
            ? `فاضلك ${info.pointsToNext} نقطة وتطلع ${info.next.name}`
            : "وصلت لأعلى طبقة!"}
        </p>
      </div>

      {/* Atmosphere layers, space at the top, Earth at the bottom */}
      <ol className="relative">
        {topDown.map((level) => {
          const reached = points >= level.minPoints;
          const isCurrent = level.id === info.current.id;
          return (
            <li
              key={level.id}
              className={cn(
                "flex items-center justify-between gap-3 px-5 py-2.5 text-sm font-bold",
                !reached && "opacity-45",
              )}
              style={{
                backgroundColor: `color-mix(in oklab, var(--layer-${level.id}) ${isCurrent ? 45 : 22}%, transparent)`,
              }}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn("h-2.5 w-2.5 rounded-full", isCurrent && "animate-twinkle")}
                  style={{ backgroundColor: `var(--layer-${level.id})` }}
                />
                {level.name}
                {isCurrent && (
                  <span className="rounded-full bg-foreground px-2 py-0.5 text-xs text-background">
                    أنت هنا
                  </span>
                )}
              </span>
              <span className="tabular-nums">{level.minPoints}+</span>
            </li>
          );
        })}
        <li aria-hidden className="relative h-12 overflow-hidden">
          <div className="absolute inset-x-[-10%] top-2 h-56 rounded-[50%] bg-linear-to-b from-layer-strato to-layer-meso shadow-[0_0_40px_0] shadow-layer-tropo/60">
            <span className="absolute right-[22%] top-2 h-5 w-20 rounded-full bg-success/50" />
            <span className="absolute right-[55%] top-4 h-4 w-14 rounded-full bg-success/50" />
          </div>
        </li>
      </ol>
    </section>
  );
}
