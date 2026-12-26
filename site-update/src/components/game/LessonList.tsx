import { Lock, Play } from "lucide-react";
import content from "@/data/content.json";
import settings from "@/data/settings.json";
import { isLessonUnlocked } from "@/lib/levels";

interface Props {
  progress: Record<string, number>;
  overrides: Record<string, string>;
  onOpen: (lessonId: string, lessonTitle: string) => void;
}

export function LessonList({ progress, overrides, onOpen }: Props) {
  const unit = content.units[0];
  if (!unit) return null;
  const ids = unit.lessons.map((l) => l.id);

  return (
    <section aria-labelledby="lessons-title">
      <h2 id="lessons-title" className="mb-3 text-xl font-black">
        دروس وحدة {unit.title}
      </h2>
      <ol className="space-y-3">
        {unit.lessons.map((lesson, i) => {
          const open = isLessonUnlocked(ids, lesson.id, progress, settings.passPercent, overrides);
          const percent = progress[lesson.id] ?? 0;
          return (
            <li
              key={lesson.id}
              className="glass animate-rise rounded-2xl p-4"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <span
                  className={
                    open
                      ? "grid h-11 w-11 place-items-center rounded-full bg-primary text-lg font-black text-primary-foreground"
                      : "grid h-11 w-11 place-items-center rounded-full bg-muted text-muted-foreground"
                  }
                >
                  {open ? i + 1 : <Lock className="h-5 w-5" aria-hidden />}
                </span>
                <div className="min-w-0">
                  <h3
                    className={
                      open
                        ? "font-bold leading-snug"
                        : "font-bold leading-snug text-muted-foreground"
                    }
                  >
                    {lesson.title}
                  </h3>
                  {open ? (
                    <div className="mt-2 flex items-center gap-2">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label={`تقدم ${lesson.title}`}
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full rounded-full bg-success"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="text-sm font-bold tabular-nums">{percent}%</span>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {overrides[lesson.id] === "locked"
                        ? "مقفول — معلمك قافل الدرس ده دلوقتي"
                        : `مقفول — بيتفتح لما توصل ${settings.passPercent}% في الدرس اللي قبله`}
                    </p>
                  )}
                </div>
                {open && (
                  <button
                    type="button"
                    onClick={() => onOpen(lesson.id, lesson.title)}
                    className="btn-neon flex h-12 shrink-0 items-center gap-1.5 rounded-full px-5 font-black"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden />
                    {percent > 0 ? "كمّل" : "ابدأ"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
