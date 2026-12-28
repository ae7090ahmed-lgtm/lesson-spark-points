import { useMutation, useQuery } from "@tanstack/react-query";
import { Award, Flame, Gift, KeyRound, PencilLine, Star, UserMinus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { allLessons, formatSeen, progressOf, studentStats, type StudentRow } from "@/lib/teacher-data";
import { AwardForm } from "./AwardForm";
import { NewPinForm } from "./NewPinForm";

type View = "info" | "award" | "adjust" | "pin" | "remove";

const TITLES: Record<View, string> = {
  info: "ملف الطالب",
  award: "جايزة",
  adjust: "تصحيح نقاط",
  pin: "رمز سري جديد",
  remove: "شيل من الفصل",
};

interface Props {
  student: StudentRow;
  onClose: () => void;
  /** Called after anything about the class's students changed. */
  onChanged: () => void;
}

export function StudentProfile({ student, onClose, onChanged }: Props) {
  const [view, setView] = useState<View>("info");
  const stats = studentStats(student);
  const progress = progressOf(student.lesson_progress);

  const awards = useQuery({
    queryKey: ["awards", student.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_awards")
        .select("id,kind,points,badge_name,message,created_at")
        .eq("student_id", student.id)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const done = () => {
    onChanged();
    void awards.refetch();
    setView("info");
  };
  const remove = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("students").delete().eq("id", student.id).select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("not removed");
    },
    onSuccess: () => {
      toast.success(`${student.nickname} اتشال من الفصل`);
      onChanged();
      onClose();
    },
  });
  const action =
    "flex h-12 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-sm font-bold hover:bg-accent";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border bg-popover">
        <DialogHeader className="pr-8 text-right sm:text-right">
          <DialogTitle className="text-xl font-black">
            {TITLES[view]} — {student.nickname}
          </DialogTitle>
          <DialogDescription>آخر دخول: {formatSeen(student.last_seen_at)}</DialogDescription>
        </DialogHeader>

        {view === "info" && (
          <div className="space-y-5">
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-muted p-3">
                <dt className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-4 w-4 text-points" aria-hidden />
                  النقاط
                </dt>
                <dd className="text-2xl font-black tabular-nums text-points">{student.points}</dd>
              </div>
              <div className="rounded-2xl bg-muted p-3">
                <dt className="text-sm text-muted-foreground">المستوى</dt>
                <dd className="font-black">{stats.level}</dd>
              </div>
              <div className="rounded-2xl bg-muted p-3">
                <dt className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                  <Flame className="h-4 w-4 text-warm" aria-hidden />
                  أيام متتالية
                </dt>
                <dd className="text-2xl font-black tabular-nums">{student.streak_days}</dd>
              </div>
            </dl>

            <section aria-labelledby="profile-lessons">
              <h3 id="profile-lessons" className="font-black">
                الدروس ({stats.completed}/{stats.totalLessons})
              </h3>
              <ul className="mt-2 space-y-1.5">
                {allLessons.map((lesson) => (
                  <li key={lesson.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm">
                    <span className="min-w-0 truncate">{lesson.title}</span>
                    <span className="font-bold tabular-nums">
                      {progress[lesson.id] === undefined ? "لسه ما بدأش" : `${progress[lesson.id]}%`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {student.badges.length > 0 && (
              <section aria-labelledby="profile-badges">
                <h3 id="profile-badges" className="font-black">
                  الشارات
                </h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {student.badges.map((name) => (
                    <li key={name} className="flex items-center gap-1.5 rounded-full border border-warm/60 bg-warm/15 px-3 py-1 text-sm font-bold">
                      <Award className="h-4 w-4 text-warm" aria-hidden />
                      {name}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="profile-awards">
              <h3 id="profile-awards" className="font-black">
                آخر الجوايز والرسائل
              </h3>
              {awards.isError && <p role="alert" className="mt-2 text-sm">ما اتحملتش.</p>}
              {awards.data?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">لسه مفيش.</p>}
              <ul className="mt-2 space-y-1.5">
                {awards.data?.map((a) => (
                  <li key={a.id} className="rounded-2xl bg-muted p-3 text-sm leading-relaxed">
                    <p className="font-bold">
                      {a.kind === "adjust" ? "تصحيح" : "جايزة"}
                      {a.points !== 0 && (
                        <span dir="ltr" className="mx-1 tabular-nums">
                          {a.points > 0 ? `+${a.points}` : a.points}
                        </span>
                      )}
                      {a.badge_name && ` · شارة: ${a.badge_name}`}
                    </p>
                    {a.message && <p className="text-muted-foreground">{a.message}</p>}
                  </li>
                ))}
              </ul>
            </section>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setView("award")} className="btn-neon flex h-12 items-center justify-center gap-1.5 rounded-full text-sm font-black">
                <Gift className="h-4 w-4" aria-hidden />
                ادي جايزة
              </button>
              <button type="button" onClick={() => setView("adjust")} className={action}>
                <PencilLine className="h-4 w-4" aria-hidden />
                تصحيح نقاط
              </button>
            </div>
            <button type="button" onClick={() => setView("pin")} className={`${action} w-full`}>
              <KeyRound className="h-4 w-4" aria-hidden />
              رمز سري جديد
            </button>
            <button
              type="button"
              onClick={() => setView("remove")}
              className="flex h-12 w-full items-center justify-center gap-1.5 rounded-full border border-destructive/60 px-3 text-sm font-bold text-destructive hover:bg-destructive/15"
            >
              <UserMinus className="h-4 w-4" aria-hidden />
              شيل من الفصل
            </button>
          </div>
        )}

        {(view === "award" || view === "adjust") && (
          <AwardForm studentIds={[student.id]} mode={view} onDone={done} onCancel={() => setView("info")} />
        )}

        {view === "pin" && (
          <NewPinForm studentId={student.id} nickname={student.nickname} onClose={() => setView("info")} />
        )}

        {view === "remove" && (
          <div className="space-y-4">
            <p className="leading-relaxed">
              متأكد إنك عايز تشيل <strong>{student.nickname}</strong> من الفصل؟ نقاطه وشاراته وكل تقدمه هيتمسحوا ومش
              هينفع يرجعوا.
            </p>
            {remove.isError && (
              <p role="alert" className="rounded-2xl bg-destructive/15 p-3 text-sm font-bold">
                ما اتشالش. جرّب تاني.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={remove.isPending}
                onClick={() => remove.mutate()}
                className="h-12 rounded-full border border-destructive bg-destructive/20 font-black hover:bg-destructive/30 disabled:opacity-60"
              >
                {remove.isPending ? "لحظة..." : "أيوه، شيله"}
              </button>
              <button type="button" onClick={() => setView("info")} className="h-12 rounded-full border border-border font-bold hover:bg-accent">
                إلغاء
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
