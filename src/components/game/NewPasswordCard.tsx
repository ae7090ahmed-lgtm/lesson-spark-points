import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Ghayma } from "@/components/game/Ghayma";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordProblem } from "@/lib/account-rules";
import { chooseNewPassword } from "@/lib/student.functions";

/** Shown after a teacher gave a temporary password: the student picks their own. */
export function NewPasswordCard({ nickname, onDone }: { nickname: string; onDone: () => void }) {
  const change = useServerFn(chooseNewPassword);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => change({ data: { password } }),
    onSuccess: (result) => {
      if (result.ok) onDone();
      else setProblem(result.error);
    },
    onError: () => setProblem("حصلت مشكلة في الاتصال. جرّب تاني."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = passwordProblem(password);
    setProblem(found);
    if (!found) submit.mutate();
  };

  return (
    <>
      <div className="flex items-end gap-3">
        <Ghayma className="h-20 w-20 shrink-0" />
        <p className="glass min-w-0 flex-1 rounded-3xl rounded-br-md px-4 py-3 leading-relaxed">
          أهلاً يا {nickname}! معلمك اداك كلمة سر مؤقتة. اختار كلمة سر جديدة ليك إنت بس.
        </p>
      </div>
      <form onSubmit={onSubmit} className="glass mt-4 space-y-4 rounded-3xl p-5" noValidate>
        <h1 className="text-2xl font-black">كلمة سر جديدة</h1>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">كلمة السر الجديدة</Label>
          <Input
            id="new-password"
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-14 rounded-2xl text-center text-lg"
            maxLength={40}
            autoComplete="new-password"
          />
          <p className="text-sm text-muted-foreground">8 خانات على الأقل (حروف أو أرقام).</p>
        </div>
        {problem && (
          <p role="alert" className="rounded-2xl bg-destructive/15 p-3 text-sm font-bold">
            {problem}
          </p>
        )}
        <button
          type="submit"
          disabled={submit.isPending}
          className="btn-neon h-14 w-full rounded-full text-lg font-black disabled:opacity-60"
        >
          {submit.isPending ? "لحظة..." : "احفظ وكمّل"}
        </button>
      </form>
    </>
  );
}
