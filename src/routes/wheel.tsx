import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import settings from "@/data/settings.json";
import type { ActivityState } from "@/lib/activity-types";
import { getActivityState, spinTheWheel } from "@/lib/activity.functions";
import type { SpinReply } from "@/lib/activity.server";
import { openStudentHome } from "@/lib/student.functions";

export const Route = createFileRoute("/wheel")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "عجلة الحظ — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: WheelPage,
});

const SLOTS = settings.wheel.slots;
const STEP = 360 / SLOTS.length;
const COLORS = [
  "--layer-tropo",
  "--layer-strato",
  "--layer-meso",
  "--layer-thermo",
  "--layer-exo",
  "--warm",
  "--success",
  "--primary",
];

function point(angle: number, radius: number): [number, number] {
  const rad = (angle * Math.PI) / 180;
  return [100 + radius * Math.sin(rad), 100 - radius * Math.cos(rad)];
}

function slicePath(i: number): string {
  const [x0, y0] = point(i * STEP, 96);
  const [x1, y1] = point((i + 1) * STEP, 96);
  return `M100,100 L${x0},${y0} A96,96 0 0 1 ${x1},${y1} Z`;
}

function WheelPage() {
  const { home, state: first } = Route.useLoaderData();
  const spin = useServerFn(spinTheWheel);
  const [state, setState] = useState<ActivityState>(first);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [reply, setReply] = useState<SpinReply | null>(null);
  const [message, setMessage] = useState(
    first.finishedLessons < 1
      ? "خلّص درس الأول علشان العجلة تتفتح!"
      : first.wheelLeft > 0
        ? "كل الخانات مكافآت. لف العجلة! 🎡"
        : "لفاتك خلصت النهاردة. ارجع بكره!",
  );
  const timer = useRef<number | null>(null);

  const canSpin = !spinning && state.finishedLessons >= 1 && state.wheelLeft > 0;

  const onSpin = async () => {
    if (!canSpin) return;
    setSpinning(true);
    setReply(null);
    setMessage("بتلف...");
    let result;
    try {
      result = await spin();
    } catch {
      setSpinning(false);
      setMessage("حصلت مشكلة. جرّب تاني.");
      return;
    }
    if (!result.ok) {
      setSpinning(false);
      setMessage(result.error);
      return;
    }
    const center = result.reply.slotIndex * STEP + STEP / 2;
    const current = ((rotation % 360) + 360) % 360;
    const delta = 360 * 6 + ((((360 - center - current) % 360) + 360) % 360);
    setRotation(rotation + delta);
    timer.current = window.setTimeout(() => {
      setSpinning(false);
      setReply(result.reply);
      setState(result.state);
      setMessage(result.reply.text);
    }, 4300);
  };

  return (
    <ActivityShell
      title="عجلة الحظ"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      <section
        className="glass glow-soft space-y-5 rounded-3xl p-5 text-center"
        aria-labelledby="wheel-title"
      >
        <h2 id="wheel-title" className="sr-only">
          العجلة
        </h2>
        <div className="relative mx-auto aspect-square w-full max-w-sm">
          <div
            className="absolute start-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent border-t-points"
            aria-hidden
          />
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full motion-reduce:transition-none"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: "transform 4.2s cubic-bezier(0.15, 0.7, 0.1, 1)",
            }}
            role="img"
            aria-label="عجلة الحظ"
          >
            {SLOTS.map((slot, i) => (
              <g key={slot.id}>
                <path
                  d={slicePath(i)}
                  fill={`var(${COLORS[i % COLORS.length]})`}
                  stroke="var(--background)"
                  strokeWidth="1.5"
                />
                <text
                  transform={`rotate(${i * STEP + STEP / 2} 100 100)`}
                  x="100"
                  y="34"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="900"
                  fill="var(--background)"
                >
                  {slot.label}
                </text>
              </g>
            ))}
            <circle cx="100" cy="100" r="9" fill="var(--background)" />
          </svg>
        </div>

        <p className="text-sm text-muted-foreground">
          لفات النهاردة المتبقية:{" "}
          <strong className="text-foreground tabular-nums">{state.wheelLeft}</strong>
        </p>

        <button
          type="button"
          onClick={() => void onSpin()}
          disabled={!canSpin}
          className="btn-neon h-14 w-full max-w-sm rounded-full text-lg font-black disabled:opacity-50"
        >
          {spinning ? "بتلف..." : "لف العجلة"}
        </button>

        {reply && (
          <p role="status" className="animate-pop rounded-2xl bg-warm/10 p-4 text-lg font-black">
            🎉 {reply.text}
          </p>
        )}
      </section>
    </ActivityShell>
  );
}
