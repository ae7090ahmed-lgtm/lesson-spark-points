import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { newPinProblem, PIN_MAX } from "@/lib/account-rules";
import { resetStudentPin } from "@/lib/teacher.functions";

interface Props {
  studentId: string;
  nickname: string;
  onClose: () => void;
}

export function NewPinForm({ studentId, nickname, onClose }: Props) {
  const [pin, setPin] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const reset = useServerFn(resetStudentPin);
  const save = useMutation({
    mutationFn: async () => {
      const { ok } = await reset({ data: { studentId, pin } });
      if (!ok) throw new Error("not saved");
    },
    onSuccess: () => {
      toast.success(`الرمز السري بتاع ${nickname} اتغيّر`);
      onClose();
    },
    onError: () => setProblem("الرمز ما اتغيّرش. جرّب تاني."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = newPinProblem(pin);
    setProblem(found);
    if (!found) save.mutate();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate autoComplete="off">
      <p className="leading-relaxed">
        الرمز القديم هيقف، و<strong>{nickname}</strong> هيخرج من أي جهاز داخل منه ويدخل بالرمز الجديد. نقاطه وتقدمه زي ما هما.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="new-pin">الرمز الجديد</Label>
        <Input
          id="new-pin"
          dir="ltr"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          maxLength={PIN_MAX}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-12 rounded-2xl text-center text-lg font-black"
        />
        <p className="text-sm text-muted-foreground">
          4 خانات على الأقل. اكتبه عندك قبل الحفظ، مش هيظهر تاني.
        </p>
      </div>
      {problem && (
        <p role="alert" className="rounded-2xl bg-destructive/15 p-3 text-sm font-bold">
          {problem}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" disabled={save.isPending} className="btn-neon h-12 rounded-full font-black disabled:opacity-60">
          {save.isPending ? "لحظة..." : "غيّر الرمز"}
        </button>
        <button type="button" onClick={onClose} className="h-12 rounded-full border border-border font-bold hover:bg-accent">
          إلغاء
        </button>
      </div>
    </form>
  );
}
