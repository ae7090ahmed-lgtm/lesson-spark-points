import { CircleHelp, Flame, Star, Volume2, VolumeX } from "lucide-react";
import settings from "@/data/settings.json";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const STEPS = [
  "افتح الدرس، اقرا الشرح البسيط، وجاوب الأسئلة.",
  `كل إجابة صح من أول مرة بـ ${settings.points.correctFirstTry} نقاط، ومن تاني محاولة بـ ${settings.points.correctSecondTry}.`,
  "لو غلطت، غيمة هتديك تلميح وفرصة تانية — ومفيش أي خصم من نقاطك.",
  `لما توصل ${settings.passPercent}% في الدرس، الدرس اللي بعده بيتفتح.`,
  "العب عجلة الحظ والبازل والمعمل، وادخل التحدي اليومي كل يوم.",
  "اصرف نقاطك في المتجر على إطارات وألقاب وأشكال لغيمة.",
];

interface Props {
  points: number;
  streakDays: number;
  muted: boolean;
  onToggleSound: () => void;
}

export function TopBar({ points, streakDays, muted, onToggleSound }: Props) {
  const iconBtn =
    "glass grid h-10 w-10 shrink-0 sm:h-11 sm:w-11 place-items-center rounded-full transition hover:glow-soft focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <header className="sticky top-0 z-20 -mx-4 px-4 py-3 backdrop-blur-md">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/favicon.svg" alt="" className="hidden h-10 w-10 shrink-0 rounded-xl sm:block" />
          <span className="truncate text-lg font-black sm:text-xl">{settings.appName}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div
            className="glass flex h-10 items-center gap-1 rounded-full px-2.5 font-bold sm:h-11 sm:px-3"
            title="سلسلة الأيام"
          >
            <Flame className="h-5 w-5 text-warm" aria-hidden />
            <span>{streakDays}</span>
            <span className="sr-only">أيام متتالية</span>
          </div>
          <div
            data-testid="points-counter"
            className="glass flex h-10 items-center gap-1 rounded-full px-2.5 text-lg font-black text-points sm:h-11 sm:px-3"
            style={{ "--tone": "var(--points)" } as React.CSSProperties}
          >
            <Star className="h-5 w-5 fill-points" aria-hidden />
            <span>{points}</span>
            <span className="sr-only">نقطة</span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className={iconBtn}
            aria-label={muted ? "شغّل الصوت" : "اكتم الصوت"}
            aria-pressed={!muted}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5 text-primary" />}
          </button>
          <Dialog>
            <DialogTrigger asChild>
              <button type="button" className={iconBtn} aria-label="مساعدة">
                <CircleHelp className="h-5 w-5" />
              </button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl border-border bg-popover">
              <DialogHeader className="pr-8 text-right sm:text-right">
                <DialogTitle className="text-xl font-black">إزاي تلعب؟</DialogTitle>
                <DialogDescription>ست خطوات بسيطة وتبقى جاهز للرحلة.</DialogDescription>
              </DialogHeader>
              <ol className="space-y-3">
                {STEPS.map((step, i) => (
                  <li key={i} className="flex gap-3 leading-relaxed">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-black text-primary-foreground">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
