import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ContestPick } from "@/lib/activity.server";
import type { FlatQuestion } from "@/lib/contest";
import { cn } from "@/lib/utils";

interface Props {
  questions: FlatQuestion[];
  /** Seconds allowed per question; leave out for no timer. */
  seconds?: number;
  busy: boolean;
  doneLabel: string;
  onDone: (picks: ContestPick[]) => void;
}

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as number;
    a[i] = a[j] as number;
    a[j] = tmp;
  }
  return a;
}

/** Plain question-by-question quiz. The parent decides what happens with the picks. */
export function QuizRunner({ questions, seconds, busy, doneLabel, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(() => shuffled(questions[0]?.options.length ?? 4));
  const [picked, setPicked] = useState<number | null>(null);
  const [picks, setPicks] = useState<ContestPick[]>([]);
  const [left, setLeft] = useState(seconds ?? 0);

  const question = questions[index];

  const choose = (option: number) => {
    if (!question || picked !== null) return;
    setPicked(option);
    setPicks((p) => [...p, { id: question.id, pick: option }]);
  };

  // Count down while the question is open; when time is up it counts as a wrong answer.
  useEffect(() => {
    if (!seconds || picked !== null || !question) return;
    if (left <= 0) {
      choose((question.answer + 1) % question.options.length);
      return;
    }
    const timer = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, picked, seconds, question]);

  if (!question) return null;
  const last = index + 1 >= questions.length;

  const next = () => {
    if (last) {
      onDone(picks);
      return;
    }
    const nextQuestion = questions[index + 1];
    setIndex(index + 1);
    setOrder(shuffled(nextQuestion?.options.length ?? 4));
    setPicked(null);
    setLeft(seconds ?? 0);
  };

  return (
    <section className="space-y-4" aria-labelledby="quiz-q">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="tabular-nums">
          {index + 1} / {questions.length}
        </span>
        {seconds ? (
          <span
            className={cn("tabular-nums", left <= 5 && picked === null && "text-destructive")}
            role="timer"
          >
            ⏱ {left} ث
          </span>
        ) : null}
      </div>
      <h2 id="quiz-q" className="glass rounded-2xl p-4 text-lg font-black leading-relaxed">
        {question.text}
      </h2>
      <ul className="space-y-3">
        {order.map((o) => {
          const right = o === question.answer;
          const showRight = picked !== null && right;
          const showWrong = picked === o && !right;
          return (
            <li key={o}>
              <button
                type="button"
                disabled={picked !== null}
                onClick={() => choose(o)}
                className={cn(
                  "glass flex min-h-14 w-full items-center gap-3 rounded-2xl p-4 text-start font-bold leading-relaxed",
                  showRight && "border-2 border-success bg-success/15",
                  showWrong && "border-2 border-destructive bg-destructive/15",
                  picked !== null && !showRight && !showWrong && "opacity-60",
                )}
              >
                <span className="min-w-0 flex-1">{question.options[o]}</span>
                {showRight && (
                  <Check className="h-5 w-5 shrink-0 text-success" aria-label="إجابة صح" />
                )}
                {showWrong && (
                  <X className="h-5 w-5 shrink-0 text-destructive" aria-label="إجابة غلط" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {picked !== null && (
        <div className="space-y-3">
          <p className="glass rounded-2xl p-4 leading-relaxed" role="status">
            <strong>التفسير:</strong> {question.explanation}
          </p>
          <button
            type="button"
            onClick={next}
            disabled={busy}
            className="btn-neon h-14 w-full rounded-full text-lg font-black disabled:opacity-50"
          >
            {last ? doneLabel : "السؤال اللي بعده"}
          </button>
        </div>
      )}
    </section>
  );
}
