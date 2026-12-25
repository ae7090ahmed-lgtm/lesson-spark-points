import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Flame, Gift, KeyRound, PencilLine, Star, UserMinus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { allLessons, formatSeen, progressOf, studentStats, type StudentRow } from "@/lib/teacher-data";
import { resetStudentPin } from "@/lib/teacher.functions";
import { AwardForm } from "./AwardForm";

type View = "info" | "award" | "adjust" | "password" | "remove";

const TITLES: Record<View, string> = {
  info: "ملف الطالب",
  award: "جايزة",
  adjust: "تصحيح نقاط",
  password: "كلمة سر جديدة",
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
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const reset = useServerFn(resetStudentPin);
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

  const makePassword = useMutation({
    mutationFn: () => reset({ data: { studentId: student.id } }),
    onSuccess: (result) => {
      if (result.password) setNewPassword(result.password);
      else toast.error("كلمة السر ما اتغيرتش. جرّب تاني.");
    },
    onError: () => toast.error("كلمة السر ما اتغيرتش. جرّب تاني."),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("students").delete().eq("id", student.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`${student.nickname} اتشال من الفصل`);
      onChanged();
      onClose();
    },
    onError: () => toast.error("الطالب ما اتشالش. جرّب تاني."),
  });

  const done = () => {
    onChanged();
    void awards.refetch();
    setView("info");
  };
  const action =
    "flex h-12 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-sm font-bold hover:bg-accent";
  const back = (
    <button type="button" onClick={() => setView("info")} className="h-12 rounded-full border border-border font-bold hover:bg-accent">
      رجوع
    </button>
  );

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
              <button type="button" onClick={() => setView("password")} className={action}>
                <KeyRound className="h-4 w-4" aria-hidden />
                كلمة سر جديدة
              </button>
              <button type="button" onClick={() => setView("remove")} className={`${action} text-destructive`}>
                <UserMinus className="h-4 w-4" aria-hidden />
                شيل من الفصل
              </button>
            </div>
          </div>
        )}

        {(view === "award" || view === "adjust") && (
          <AwardForm studentIds={[student.id]} mode={view} onDone={done} onCancel={() => setView("info")} />
        )}

        {view === "password" && (
          <div className="space-y-4">
            {newPassword ? (
              <>
                <p className="leading-relaxed">
                  دي كلمة السر المؤقتة. اكتبها أو اديها للطالب دلوقتي — مش هتظهر تاني. أول ما يدخل بيها هيختار كلمة سر جديدة.
                </p>
                <p dir="ltr" data-testid="temp-password" className="rounded-2xl bg-muted p-4 text-center text-3xl font-black tracking-widest">
                  {newPassword}
                </p>
                <button type="button" onClick={onClose} className="btn-neon h-12 w-full rounded-full font-black">
                  تمام
                </button>
              </>
            ) : (
              <>
                <p className="leading-relaxed">
                  هنعمل كلمة سر مؤقتة لـ {student.nickname}. كلمة السر القديمة هتتلغي، ولو فاتح على أي جهاز هيتخرّج منه.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => makePassword.mutate()}
                    disabled={makePassword.isPending}
                    className="btn-neon h-12 rounded-full font-black disabled:opacity-60"
                  >
                    {makePassword.isPending ? "لحظة..." : "اعمل كلمة سر"}
                  </button>
                  {back}
                </div>
              </>
            )}
          </div>
        )}

        {view === "remove" && (
          <div className="space-y-4">
            <p className="leading-relaxed">
              متأكد إنك عايز تشيل {student.nickname} من الفصل؟ نقاطه وتقدمه وشاراته هيتمسحوا ومش هيرجعوا.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
                className="h-12 rounded-full bg-destructive font-black text-destructive-foreground disabled:opacity-60"
              >
                {remove.isPending ? "لحظة..." : "أيوه، شيله"}
              </button>
              {back}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
