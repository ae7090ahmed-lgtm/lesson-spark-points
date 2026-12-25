import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Copy, Download, Gift } from "lucide-react";
import { useState } from "react";
import { AwardForm } from "@/components/teacher/AwardForm";
import { LessonLocks } from "@/components/teacher/LessonLocks";
import { StudentProfile } from "@/components/teacher/StudentProfile";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import { downloadBlob } from "@/lib/download";
import { buildCsv, formatSeen, reportRows, studentStats, type StudentRow } from "@/lib/teacher-data";
import { copyInvite } from "./teacher.index";

export const Route = createFileRoute("/teacher/$classId")({
  component: ClassPage,
});

function stringRecord(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (typeof v === "string") out[k] = v;
  }
  return out;
}

function ClassPage() {
  const { classId } = Route.useParams();
  const { data: session } = lovable.auth.useSession();
  const qc = useQueryClient();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [classAward, setClassAward] = useState(false);

  const cls = useQuery({
    queryKey: ["class", classId],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("id,name,code,lesson_overrides")
        .eq("id", classId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const students = useQuery({
    queryKey: ["students", classId],
    enabled: !!session,
    queryFn: async (): Promise<StudentRow[]> => {
      const { data, error } = await supabase
        .from("students")
        .select("id,nickname,points,streak_days,hints,lesson_progress,badges,last_seen_at")
        .eq("class_id", classId)
        .order("points", { ascending: false })
        .order("id");
      if (error) throw error;
      return data;
    },
  });

  if (cls.isPending) return <p className="text-muted-foreground">بنحمّل الفصل...</p>;
  if (cls.isError) {
    return (
      <p role="alert" className="rounded-2xl bg-destructive/15 p-4">
        الفصل ما اتحملش. حدّث الصفحة وجرّب تاني.
      </p>
    );
  }
  if (!cls.data) {
    return (
      <div className="glass rounded-3xl p-6 text-center">
        <p className="font-bold">الفصل ده مش موجود أو مش من فصولك.</p>
        <Link to="/teacher" className="btn-neon mt-4 inline-flex h-12 items-center rounded-full px-6 font-black">
          فصولي
        </Link>
      </div>
    );
  }

  const klass = cls.data;
  const rows = students.data ?? [];
  const profile = rows.find((s) => s.id === profileId) ?? null;
  const refreshStudents = () => {
    void qc.invalidateQueries({ queryKey: ["students", classId] });
    void qc.invalidateQueries({ queryKey: ["classes"] });
  };
  const downloadReport = () => {
    const csv = buildCsv(reportRows(rows));
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `تقرير ${klass.name}.csv`);
  };
  const ghost =
    "flex h-12 items-center justify-center gap-1.5 rounded-full border border-border px-5 font-bold hover:bg-accent disabled:opacity-50";

  return (
    <div className="space-y-6">
      <Link to="/teacher" className="inline-flex items-center gap-1 text-sm text-muted-foreground underline">
        <ArrowRight className="h-4 w-4" aria-hidden />
        فصولي
      </Link>

      <section className="glass grid gap-4 rounded-3xl p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-black">{klass.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">كود الفصل</p>
          <p dir="ltr" className="text-right text-3xl font-black tracking-[0.3em]">
            {klass.code}
          </p>
        </div>
        <button type="button" onClick={() => copyInvite(klass.code)} className={ghost}>
          <Copy className="h-4 w-4" aria-hidden />
          رابط الدعوة
        </button>
      </section>

      <section aria-labelledby="students-title" className="glass rounded-3xl p-5">
        <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <h2 id="students-title" className="text-xl font-black">
            الطلاب ({rows.length})
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setClassAward(true)}
              disabled={rows.length === 0}
              className="btn-neon flex h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-black disabled:opacity-50"
            >
              <Gift className="h-4 w-4" aria-hidden />
              جايزة للفصل كله
            </button>
            <button type="button" onClick={downloadReport} disabled={rows.length === 0} className={`${ghost} px-4 text-sm`}>
              <Download className="h-4 w-4" aria-hidden />
              تحميل التقرير
            </button>
          </div>
        </div>
        {students.isError && <p role="alert">الطلاب ما اتحملوش. حدّث الصفحة.</p>}
        {students.isPending && <p className="text-muted-foreground">بنحمّل الطلاب...</p>}
        {students.data?.length === 0 && (
          <p className="text-muted-foreground">
            لسه مفيش طلاب. ادي الطلاب الكود <strong dir="ltr">{klass.code}</strong> أو ابعت رابط الدعوة.
          </p>
        )}
        {rows.length > 0 && (
          <>
            <p className="mb-2 text-sm text-muted-foreground">دوس على اسم الطالب تفتح ملفه.</p>
            <Table>
              <TableHeader>
                <TableRow>
                  {["الاسم المستعار", "النقاط", "المستوى", "الدروس المكتملة", "نسبة النجاح", "آخر دخول"].map((h) => (
                    <TableHead key={h} className="whitespace-nowrap text-right">
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => {
                  const st = studentStats(s);
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setProfileId(s.id)}
                          className="min-h-10 rounded-full px-2 text-right font-bold text-primary underline underline-offset-4"
                        >
                          {s.nickname}
                        </button>
                      </TableCell>
                      <TableCell className="font-black tabular-nums text-points">{s.points}</TableCell>
                      <TableCell className="whitespace-nowrap">{st.level}</TableCell>
                      <TableCell className="tabular-nums">
                        {st.completed}/{st.totalLessons}
                      </TableCell>
                      <TableCell className="tabular-nums">{st.passRate === null ? "—" : `${st.passRate}%`}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{formatSeen(s.last_seen_at)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}
      </section>

      <LessonLocks
        classId={classId}
        overrides={stringRecord(klass.lesson_overrides)}
        onChanged={() => void qc.invalidateQueries({ queryKey: ["class", classId] })}
      />

      {profile && (
        <StudentProfile
          key={profile.id}
          student={profile}
          onClose={() => setProfileId(null)}
          onChanged={refreshStudents}
        />
      )}

      <Dialog open={classAward} onOpenChange={setClassAward}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border bg-popover">
          <DialogHeader className="pr-8 text-right sm:text-right">
            <DialogTitle className="text-xl font-black">جايزة للفصل كله</DialogTitle>
            <DialogDescription>هتوصل لكل طلاب {klass.name} ({rows.length}).</DialogDescription>
          </DialogHeader>
          <AwardForm
            studentIds={rows.map((s) => s.id)}
            mode="award"
            onDone={() => {
              refreshStudents();
              setClassAward(false);
            }}
            onCancel={() => setClassAward(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
