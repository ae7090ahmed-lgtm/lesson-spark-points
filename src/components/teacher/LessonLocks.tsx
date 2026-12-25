import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { allLessons, withLessonRule, type LessonRule } from "@/lib/teacher-data";

const RULES: { value: LessonRule; label: string }[] = [
  { value: "auto", label: "تلقائي" },
  { value: "open", label: "مفتوح" },
  { value: "locked", label: "مقفول" },
];

interface Props {
  classId: string;
  overrides: Record<string, string>;
  onChanged: () => void;
}

export function LessonLocks({ classId, overrides, onChanged }: Props) {
  const save = useMutation({
    mutationFn: async (next: Record<string, string>) => {
      const { error } = await supabase.from("classes").update({ lesson_overrides: next }).eq("id", classId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("اتحفظ");
      onChanged();
    },
    onError: () => toast.error("ما اتحفظش. جرّب تاني."),
  });

  return (
    <section aria-labelledby="locks-title" className="glass rounded-3xl p-5">
      <h2 id="locks-title" className="text-xl font-black">
        دروس الفصل
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        "تلقائي": الدرس بيتفتح لما الطالب يعدي اللي قبله. "مفتوح" و"مقفول" بيتطبقوا على الفصل كله.
      </p>
      <ul className="mt-4 space-y-3">
        {allLessons.map((lesson, i) => {
          const current: LessonRule =
            overrides[lesson.id] === "open" ? "open" : overrides[lesson.id] === "locked" ? "locked" : "auto";
          return (
            <li key={lesson.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <p className="min-w-0 font-bold leading-snug">
                {i + 1}. {lesson.title}
              </p>
              <div
                role="radiogroup"
                aria-label={`حالة ${lesson.title}`}
                className="grid grid-cols-3 gap-1 rounded-full border border-border p-1"
              >
                {RULES.map((rule) => (
                  <button
                    key={rule.value}
                    type="button"
                    role="radio"
                    aria-checked={current === rule.value}
                    disabled={save.isPending}
                    onClick={() => {
                      if (current !== rule.value) save.mutate(withLessonRule(overrides, lesson.id, rule.value));
                    }}
                    className={
                      current === rule.value
                        ? "h-10 rounded-full bg-primary px-4 text-sm font-black text-primary-foreground"
                        : "h-10 rounded-full px-4 text-sm font-bold hover:bg-accent"
                    }
                  >
                    {rule.label}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
