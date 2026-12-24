import { createFileRoute } from "@tanstack/react-router";
import { Lightbulb } from "lucide-react";
import guide from "@/data/teacher-guide.json";

export const Route = createFileRoute("/teacher/guide")({
  component: Guide,
});

function Guide() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">دليل المعلم</h1>
      <ol className="space-y-3">
        {guide.steps.map((step, i) => (
          <li key={step.title} className="glass flex gap-4 rounded-3xl p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-lg font-black text-primary-foreground">
              {i + 1}
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-black">{step.title}</h2>
              <p className="mt-1 leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className="glass rounded-3xl p-5" aria-labelledby="tips">
        <h2 id="tips" className="flex items-center gap-2 text-lg font-black">
          <Lightbulb className="h-5 w-5 text-warm" aria-hidden />
          نصايح لاستخدام التطبيق في الحصة
        </h2>
        <ul className="mt-3 list-disc space-y-2 pr-5 leading-relaxed">
          {guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
