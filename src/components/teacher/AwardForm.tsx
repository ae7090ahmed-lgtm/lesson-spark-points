import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  studentIds: string[];
  /** "award": points, a special badge and a message. "adjust": fix points up or down. */
  mode: "award" | "adjust";
  onDone: () => void;
  onCancel: () => void;
}

const MAX_POINTS = 1000;

export function AwardForm({ studentIds, mode, onDone, onCancel }: Props) {
  const [points, setPoints] = useState("");
  const [badge, setBadge] = useState("");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (amount: number) => {
      const { data, error } = await supabase.rpc("award_students", {
        _student_ids: studentIds,
        _points: amount,
        _badge: mode === "award" ? badge : "",
        _message: message,
        _kind: mode,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (count) => {
      toast.success(mode === "award" ? `الجايزة اتبعتت لـ ${count} طالب` : "النقاط اتصححت");
      onDone();
    },
    onError: () => setProblem("ما اتحفظش. جرّب تاني."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = points.trim() === "" ? 0 : Number(points);
    if (!Number.isInteger(amount) || Math.abs(amount) > MAX_POINTS) {
      setProblem(`اكتب رقم صحيح لحد ${MAX_POINTS}.`);
      return;
    }
    if (mode === "award" && amount < 0) {
      setProblem("الجايزة ما ينفعش تبقى بالسالب. استخدم \"تصحيح نقاط\".");
      return;
    }
    if (mode === "adjust" && amount === 0) {
      setProblem("اكتب عدد النقاط بالموجب أو بالسالب.");
      return;
    }
    if (mode === "award" && amount === 0 && !badge.trim() && !message.trim()) {
      setProblem("اكتب نقاط أو شارة أو رسالة.");
      return;
    }
    setProblem(null);
    save.mutate(amount);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="award-points">{mode === "award" ? "نقاط (اختياري)" : "عدد النقاط (+ أو -)"}</Label>
        <Input
          id="award-points"
          dir="ltr"
          inputMode="numeric"
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          placeholder={mode === "award" ? "20" : "-10"}
          className="h-12 rounded-2xl text-center text-lg font-black"
        />
        {mode === "adjust" && (
          <p className="text-sm text-muted-foreground">النقاط عمرها ما تنزل تحت الصفر.</p>
        )}
      </div>
      {mode === "award" && (
        <div className="space-y-1.5">
          <Label htmlFor="award-badge">شارة خاصة (اختياري)</Label>
          <Input
            id="award-badge"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            maxLength={40}
            placeholder="مثلاً: نجم الأسبوع"
            className="h-12 rounded-2xl text-base"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="award-message">{mode === "award" ? "رسالة تشجيع (اختياري)" : "ملحوظة للطالب (اختياري)"}</Label>
        <Textarea
          id="award-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={300}
          rows={3}
          className="rounded-2xl text-base"
        />
      </div>
      {problem && (
        <p role="alert" className="rounded-2xl bg-destructive/15 p-3 text-sm font-bold">
          {problem}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" disabled={save.isPending} className="btn-neon h-12 rounded-full font-black disabled:opacity-60">
          {save.isPending ? "لحظة..." : mode === "award" ? "ابعت" : "صحّح"}
        </button>
        <button type="button" onClick={onCancel} className="h-12 rounded-full border border-border font-bold hover:bg-accent">
          إلغاء
        </button>
      </div>
    </form>
  );
}
