import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Copy } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import { formatSeen, studentStats, type StudentRow } from "@/lib/teacher-data";
import { copyInvite } from "./teacher.index";

export const Route = createFileRoute("/teacher/$classId")({
  component: ClassPage,
});

function ClassPage() {
  const { classId } = Route.useParams();
  const { data: session } = lovable.auth.useSession();

  const cls = useQuery({
    queryKey: ["class", classId],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from("classes").select("id,name,code").eq("id", classId).maybeSingle();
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
        <button
          type="button"
          onClick={() => copyInvite(klass.code)}
          className="flex h-12 items-center justify-center gap-1.5 rounded-full border border-border px-5 font-bold hover:bg-accent"
        >
          <Copy className="h-4 w-4" aria-hidden />
          رابط الدعوة
        </button>
      </section>

      <section aria-labelledby="students-title" className="glass rounded-3xl p-5">
        <h2 id="students-title" className="mb-3 text-xl font-black">
          الطلاب ({rows.length})
        </h2>
        {students.isError && <p role="alert">الطلاب ما اتحملوش. حدّث الصفحة.</p>}
        {students.isPending && <p className="text-muted-foreground">بنحمّل الطلاب...</p>}
        {students.data?.length === 0 && (
          <p className="text-muted-foreground">
            لسه مفيش طلاب. ادي الطلاب الكود <strong dir="ltr">{klass.code}</strong> أو ابعت رابط الدعوة.
          </p>
        )}
        {rows.length > 0 && (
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
                    <TableCell className="font-bold">{s.nickname}</TableCell>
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
        )}
      </section>
    </div>
  );
}
