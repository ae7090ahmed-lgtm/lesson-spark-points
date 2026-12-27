import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Trash2, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/teacher/")({
  component: Classes,
});

export function copyInvite(code: string) {
  const link = `${window.location.origin}/join?code=${code}`;
  navigator.clipboard.writeText(link).then(
    () => toast.success("رابط الدعوة اتنسخ"),
    () => toast.message(link),
  );
}

function Classes() {
  const { data: session } = lovable.auth.useSession();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [doomed, setDoomed] = useState<{ id: string; name: string; count: number } | null>(null);

  const classes = useQuery({
    queryKey: ["classes"],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("id,name,code,students(count)")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async (className: string) => {
      if (!session) throw new Error("no session");
      const { error } = await supabase.from("classes").insert({ name: className, teacher_id: session.user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      toast.success("الفصل اتعمل");
      void qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: () => toast.error("الفصل ما اتعملش. جرّب تاني."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("classes").delete().eq("id", id).select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("not deleted");
    },
    onSuccess: () => {
      setDoomed(null);
      toast.success("الفصل اتحذف");
      void qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: () => toast.error("الفصل ما اتحذفش. جرّب تاني."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      toast.error("اسم الفصل من 2 لـ 40 حرف.");
      return;
    }
    create.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">فصولي</h1>

      <form onSubmit={onSubmit} className="glass grid gap-3 rounded-3xl p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="class-name">اسم فصل جديد</Label>
          <Input
            id="class-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="مثلاً: أولى ثانوي 1/3"
            className="h-12 rounded-2xl text-base"
          />
        </div>
        <button type="submit" disabled={create.isPending} className="btn-neon h-12 rounded-full px-6 font-black disabled:opacity-60">
          اعمل فصل
        </button>
      </form>

      {classes.isError && (
        <p role="alert" className="rounded-2xl bg-destructive/15 p-4">
          الفصول ما اتحملتش. حدّث الصفحة وجرّب تاني.
        </p>
      )}
      {classes.isPending && <p className="text-muted-foreground">بنحمّل فصولك...</p>}
      {classes.data?.length === 0 && (
        <p className="glass rounded-3xl p-6 text-center text-muted-foreground">
          لسه معندكش فصول. اكتب اسم أول فصل فوق وابدأ.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {classes.data?.map((c) => (
          <li key={c.id} className="glass animate-rise rounded-3xl p-5">
            <h2 className="truncate text-xl font-black">{c.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-4 w-4" aria-hidden />
              {c.students[0]?.count ?? 0} طالب
            </p>
            <p className="mt-3 text-sm text-muted-foreground">كود الفصل</p>
            <p dir="ltr" className="text-right text-3xl font-black tracking-[0.3em]">
              {c.code}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                to="/teacher/$classId"
                params={{ classId: c.id }}
                className="btn-neon flex h-12 items-center justify-center rounded-full font-black"
              >
                افتح الفصل
              </Link>
              <button
                type="button"
                onClick={() => copyInvite(c.code)}
                className="flex h-12 items-center justify-center gap-1.5 rounded-full border border-border font-bold hover:bg-accent"
              >
                <Copy className="h-4 w-4" aria-hidden />
                رابط الدعوة
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDoomed({ id: c.id, name: c.name, count: c.students[0]?.count ?? 0 })}
              className="mt-2 flex h-12 w-full items-center justify-center gap-1.5 rounded-full border border-destructive/60 text-sm font-bold text-destructive hover:bg-destructive/15"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              حذف الفصل
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={doomed !== null} onOpenChange={(open) => !open && setDoomed(null)}>
        <DialogContent className="rounded-3xl border-border bg-popover">
          <DialogHeader className="pr-8 text-right sm:text-right">
            <DialogTitle className="text-xl font-black">حذف الفصل — {doomed?.name}</DialogTitle>
            <DialogDescription>
              الفصل وكل طلابه ({doomed?.count ?? 0}) ونقاطهم وجوايزهم هيتمسحوا ومش هينفع يرجعوا.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => doomed && remove.mutate(doomed.id)}
              className="h-12 rounded-full border border-destructive bg-destructive/20 font-black hover:bg-destructive/30 disabled:opacity-60"
            >
              {remove.isPending ? "لحظة..." : "أيوه، احذف"}
            </button>
            <button type="button" onClick={() => setDoomed(null)} className="h-12 rounded-full border border-border font-bold hover:bg-accent">
              إلغاء
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
