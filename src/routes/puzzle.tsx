import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import content from "@/data/content.json";
import type { ActivityState, Puzzle } from "@/lib/activity-types";
import { finishPuzzle, getActivityState } from "@/lib/activity.functions";
import { openStudentHome } from "@/lib/student.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/puzzle")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "حل البازل — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: PuzzlePage,
});

const PUZZLES = content.puzzles as unknown as Puzzle[];

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

interface PlayProps {
  onSolved: (answer: string[]) => Promise<boolean>;
  onNote: (text: string) => void;
  busy: boolean;
}

function OrderPlay({
  puzzle,
  onSolved,
  onNote,
  busy,
}: PlayProps & { puzzle: Extract<Puzzle, { type: "order" }> }) {
  const [pool, setPool] = useState(() => shuffled(puzzle.items));
  const [picked, setPicked] = useState<string[]>([]);

  const reset = () => {
    setPool(shuffled(puzzle.items));
    setPicked([]);
  };

  const pick = async (item: string) => {
    if (busy) return;
    const next = [...picked, item];
    setPicked(next);
    if (next.length === puzzle.items.length) {
      const ok = await onSolved(next);
      if (!ok) {
        onNote("الترتيب مش صح. ابدأ من الأول وركّز!");
        reset();
      }
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        اضغط على العناصر بالترتيب الصح، واحد ورا التاني.
      </p>
      <ol className="min-h-14 space-y-2" aria-label="ترتيبك">
        {picked.map((item, i) => (
          <li key={item} className="glass flex items-center gap-3 rounded-2xl p-3 font-bold">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-black text-primary-foreground">
              {i + 1}
            </span>
            {item}
          </li>
        ))}
      </ol>
      <ul className="grid gap-2 sm:grid-cols-2">
        {pool
          .filter((item) => !picked.includes(item))
          .map((item) => (
            <li key={item}>
              <button
                type="button"
                onClick={() => void pick(item)}
                disabled={busy}
                className="glass hover:glow-soft min-h-12 w-full rounded-2xl p-3 font-bold"
              >
                {item}
              </button>
            </li>
          ))}
      </ul>
      {picked.length > 0 && (
        <button type="button" onClick={reset} className="glass h-11 rounded-full px-5 font-bold">
          ابدأ من الأول
        </button>
      )}
    </div>
  );
}

function MatchPlay({
  puzzle,
  onSolved,
  onNote,
  busy,
}: PlayProps & { puzzle: Extract<Puzzle, { type: "match" }> }) {
  const lefts = puzzle.pairs.map((p) => p[0] as string);
  const [rights] = useState(() => shuffled(puzzle.pairs.map((p) => p[1] as string)));
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Record<string, string>>({});

  const chooseRight = async (right: string) => {
    if (!selected || busy) return;
    const pair = puzzle.pairs.find((p) => p[0] === selected);
    if (!pair || pair[1] !== right) {
      onNote("التوصيلة دي مش صح. جرّب تاني!");
      setSelected(null);
      return;
    }
    const next = { ...matched, [selected]: right };
    setMatched(next);
    setSelected(null);
    onNote("صح! كمّل.");
    if (Object.keys(next).length === puzzle.pairs.length) {
      await onSolved(Object.entries(next).map(([l, r]) => `${l}|${r}`));
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        اضغط على عنصر من اليمين، وبعدين على اللي يناسبه من الشمال.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <ul className="space-y-2">
          {lefts.map((left) => (
            <li key={left}>
              <button
                type="button"
                onClick={() => setSelected(left)}
                disabled={left in matched || busy}
                aria-pressed={selected === left}
                className={cn(
                  "glass min-h-14 w-full rounded-2xl p-3 text-start font-bold leading-snug",
                  selected === left && "border-2 border-primary glow-soft",
                  left in matched && "border-2 border-success bg-success/15",
                )}
              >
                {left}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-2">
          {rights.map((right) => (
            <li key={right}>
              <button
                type="button"
                onClick={() => void chooseRight(right)}
                disabled={Object.values(matched).includes(right) || !selected || busy}
                className={cn(
                  "glass min-h-14 w-full rounded-2xl p-3 text-start font-bold leading-snug disabled:opacity-60",
                  Object.values(matched).includes(right) && "border-2 border-success bg-success/15",
                )}
              >
                {right}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PuzzlePage() {
  const { home, state: first } = Route.useLoaderData();
  const finish = useServerFn(finishPuzzle);
  const [state, setState] = useState<ActivityState>(first);
  const [current, setCurrent] = useState<Puzzle | null>(null);
  const [solved, setSolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("اختار بازل وابدأ. أول مرة تحل كل بازل بتاخد نقاط. 🧩");

  const submit = async (puzzle: Puzzle, answer: string[]): Promise<boolean> => {
    setBusy(true);
    try {
      const result = await finish({ data: { id: puzzle.id, answer } });
      if (!result.ok) {
        setMessage(result.error);
        return false;
      }
      setState(result.state);
      setSolved(true);
      setMessage(
        result.reply.limited
          ? "حليتها صح! بس خلّصت حدّك النهاردة، فمفيش نقاط. ارجع بكره."
          : result.reply.awarded > 0
            ? `برافو! حليتها صح وخدت +${result.reply.awarded} نقطة 🎉`
            : "حليتها صح! خدت نقاطها قبل كده.",
      );
      return true;
    } catch {
      setMessage("حصلت مشكلة. جرّب تاني.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActivityShell
      title="حل البازل"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      <p className="text-sm text-muted-foreground">
        بازلات فاضلة النهاردة: {state.puzzlePlaysLeft}
      </p>
      {!current && (
        <ul className="space-y-3" aria-label="البازلات">
          {PUZZLES.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setCurrent(p);
                  setSolved(false);
                  setMessage(p.title);
                }}
                className="glass hover:glow-soft flex min-h-16 w-full items-center gap-3 rounded-2xl p-4 text-start font-bold"
              >
                <span className="min-w-0 flex-1">{p.title}</span>
                {state.puzzlesDone.includes(p.id) && (
                  <Check className="h-5 w-5 shrink-0 text-success" aria-label="اتحلت" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && (
        <section className="glass space-y-4 rounded-3xl p-5" aria-labelledby="puz-title">
          <h2 id="puz-title" className="text-lg font-black">
            {current.title}
          </h2>
          {!solved && current.type === "order" && (
            <OrderPlay
              key={current.id}
              puzzle={current}
              busy={busy}
              onNote={setMessage}
              onSolved={(a) => submit(current, a)}
            />
          )}
          {!solved && current.type === "match" && (
            <MatchPlay
              key={current.id}
              puzzle={current}
              busy={busy}
              onNote={setMessage}
              onSolved={(a) => submit(current, a)}
            />
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCurrent(null)}
              className="btn-neon h-12 rounded-full px-6 font-black"
            >
              {solved ? "بازل تاني" : "رجوع للقايمة"}
            </button>
          </div>
        </section>
      )}
    </ActivityShell>
  );
}
