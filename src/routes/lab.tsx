import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import content from "@/data/content.json";
import type { ActivityState, Lab } from "@/lib/activity-types";
import { finishLab, getActivityState } from "@/lib/activity.functions";
import { openStudentHome } from "@/lib/student.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lab")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "المعمل الغامض — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: LabPage,
});

const LABS = content.labs as unknown as Lab[];

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-2">
      <span className="font-bold">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-3 w-full accent-[var(--primary)]"
      />
    </label>
  );
}

function MountainLab() {
  const [km, setKm] = useState(0);
  const temp = 20 - 6.5 * km;
  return (
    <div className="space-y-3">
      <p>حرارة سفح الجبل 20°C. حرّك الارتفاع وشوف الحرارة (بتقل 6.5°C لكل 1 كم).</p>
      <Slider label={`الارتفاع: ${km} كم`} value={km} min={0} max={8} step={0.5} onChange={setKm} />
      <p className="text-xl font-black tabular-nums">الحرارة: {temp.toFixed(1)}°C</p>
      <p className={cn("font-bold", temp < 0 ? "text-primary" : "text-warm")}>
        {temp < 0 ? "❄️ أقل من الصفر: بيتكون جليد" : "☀️ أعلى من الصفر: مفيش جليد"}
      </p>
    </div>
  );
}

function GreenhouseLab() {
  const [level, setLevel] = useState(30);
  const rays = Math.max(1, Math.round(level / 20));
  return (
    <div className="space-y-3">
      <p>
        الأرض بتشع أشعة تحت حمراء، والغازات الدفيئة بتمتص جزء منها وتعيده للأرض. زوّد الغازات وشوف.
      </p>
      <Slider
        label="كمية الغازات الدفيئة"
        value={level}
        min={0}
        max={100}
        step={10}
        onChange={setLevel}
      />
      <p className="text-2xl" aria-label={`${rays} أشعة راجعة للأرض`}>
        {"🔥".repeat(rays)}
      </p>
      <p className="font-bold">
        كل ما الغازات زادت، رجع للأرض إشعاع حراري أكتر وسخّنها. (رسم توضيحي، من غير أرقام)
      </p>
    </div>
  );
}

const OZONE_STEPS = [
  "جزيء أكسجين O₂ بيمتص أشعة فوق بنفسجية.",
  "الجزيء بيتفكك لذرتين أكسجين نشطتين.",
  "كل ذرة بتتحد مع O₂ وتكوّن أوزون O₃. الطبقة اتكوّنت! 🛡️",
  "دلوقتي دخلت ذرة كلور حرة (Cl) من CFCs...",
  "الكلور بيتفاعل مع O₃ وبيكوّن ClO وO₂: الأوزون اتدمر، والكلور بيكمّل يدمر غيره. 💥",
];

function OzoneLab() {
  const [step, setStep] = useState(0);
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {OZONE_STEPS.slice(0, step + 1).map((text, i) => (
          <li
            key={text}
            className={cn(
              "glass animate-rise rounded-2xl p-3 font-bold",
              i === step && "border-2 border-primary",
            )}
          >
            {i + 1}. {text}
          </li>
        ))}
      </ol>
      {step < OZONE_STEPS.length - 1 && (
        <button
          type="button"
          onClick={() => setStep(step + 1)}
          className="btn-neon h-12 rounded-full px-6 font-black"
        >
          الخطوة اللي بعدها
        </button>
      )}
    </div>
  );
}

function PressureLab() {
  const [km, setKm] = useState(0);
  const pressure = 1013 * 0.5 ** (km / 5.5);
  return (
    <div className="space-y-3">
      <p>اطلع بالمنطاد. الضغط الجوي بيقل للنص تقريباً كل 5.5 كم.</p>
      <Slider
        label={`الارتفاع: ${km} كم`}
        value={km}
        min={0}
        max={11}
        step={0.5}
        onChange={setKm}
      />
      <p className="text-xl font-black tabular-nums">الضغط: {pressure.toFixed(1)} مللي بار</p>
    </div>
  );
}

const VIEWS: Record<string, () => React.ReactElement> = {
  lab1: MountainLab,
  lab2: GreenhouseLab,
  lab3: OzoneLab,
  lab4: PressureLab,
};

type Phase = "predict" | "explore" | "done";

function LabPlay({
  lab,
  onFinish,
  busy,
}: {
  lab: Lab;
  onFinish: (prediction: number) => void;
  busy: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("predict");
  const [prediction, setPrediction] = useState<number | null>(null);
  const View = VIEWS[lab.id];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{lab.description}</p>
      <h3 className="glass rounded-2xl p-4 text-lg font-black leading-relaxed">{lab.question}</h3>
      <ul className="space-y-2">
        {lab.options.map((option, i) => {
          const revealed = phase !== "predict";
          return (
            <li key={option}>
              <button
                type="button"
                disabled={revealed}
                onClick={() => {
                  setPrediction(i);
                  setPhase("explore");
                }}
                className={cn(
                  "glass min-h-12 w-full rounded-2xl p-3 text-start font-bold",
                  revealed && i === lab.answer && "border-2 border-success bg-success/15",
                  revealed &&
                    i === prediction &&
                    i !== lab.answer &&
                    "border-2 border-destructive bg-destructive/15",
                )}
              >
                {option}
              </button>
            </li>
          );
        })}
      </ul>
      {phase !== "predict" && (
        <div className="space-y-4">
          <p className="glass rounded-2xl p-4 leading-relaxed" role="status">
            <strong>{prediction === lab.answer ? "توقعك صح! 🎯 " : "مش بالظبط. "}</strong>
            {lab.explanation}
          </p>
          {View && (
            <div className="glass rounded-2xl p-4">
              <View />
            </div>
          )}
          <button
            type="button"
            disabled={busy || phase === "done"}
            onClick={() => {
              if (prediction === null) return;
              setPhase("done");
              onFinish(prediction);
            }}
            className="btn-neon h-14 w-full rounded-full text-lg font-black disabled:opacity-50"
          >
            {phase === "done" ? "تمام" : "خلّصت التجربة"}
          </button>
        </div>
      )}
    </div>
  );
}

function LabPage() {
  const { home, state: first } = Route.useLoaderData();
  const finish = useServerFn(finishLab);
  const [state, setState] = useState<ActivityState>(first);
  const [current, setCurrent] = useState<Lab | null>(null);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("اختار تجربة. خمّن الأول، وبعدين جرّب وافهم السبب. 🔬");

  const onFinish = async (lab: Lab, prediction: number) => {
    setBusy(true);
    try {
      const result = await finish({ data: { id: lab.id, prediction } });
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setState(result.state);
      setFinished(true);
      setMessage(
        result.reply.limited
          ? "خلّصت حدّك النهاردة، فمفيش نقاط. ارجع بكره!"
          : result.reply.awarded > 0
            ? `برافو! +${result.reply.awarded} نقطة 🎉`
            : "خدت نقاط التجربة دي قبل كده.",
      );
    } catch {
      setMessage("حصلت مشكلة. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActivityShell
      title="المعمل الغامض"
      points={state.points}
      streakDays={home.streakDays}
      theme={home.theme}
      message={message}
    >
      <p className="text-sm text-muted-foreground">تجارب فاضلة النهاردة: {state.labPlaysLeft}</p>
      {!current && (
        <ul className="space-y-3" aria-label="التجارب">
          {LABS.map((lab) => (
            <li key={lab.id}>
              <button
                type="button"
                onClick={() => {
                  setCurrent(lab);
                  setFinished(false);
                  setMessage(lab.title);
                }}
                className="glass hover:glow-soft flex min-h-16 w-full items-center gap-3 rounded-2xl p-4 text-start"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-black">{lab.title}</span>
                  <span className="block text-sm text-muted-foreground">{lab.description}</span>
                </span>
                {state.labsDone.includes(lab.id) && (
                  <Check className="h-5 w-5 shrink-0 text-success" aria-label="اتعملت" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && (
        <section className="glass space-y-4 rounded-3xl p-5" aria-labelledby="lab-title">
          <h2 id="lab-title" className="text-lg font-black">
            {current.title}
          </h2>
          <LabPlay
            key={current.id}
            lab={current}
            busy={busy}
            onFinish={(p) => void onFinish(current, p)}
          />
          {finished && (
            <button
              type="button"
              onClick={() => setCurrent(null)}
              className="glass h-12 rounded-full px-6 font-black"
            >
              تجربة تانية
            </button>
          )}
        </section>
      )}
    </ActivityShell>
  );
}
