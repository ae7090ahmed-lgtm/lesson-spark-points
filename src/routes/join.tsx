import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Ghayma } from "@/components/game/Ghayma";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { credentialsProblem } from "@/lib/account-rules";
import { joinClass, signInStudent } from "@/lib/student.functions";

const TITLE = "دخول الطالب — رحلة الغلاف";
const DESCRIPTION = "ادخل بكود الفصل واسم مستعار وكلمة سر وابدأ رحلتك في الغلاف الجوي.";

export const Route = createFileRoute("/join")({
  validateSearch: (s: Record<string, unknown>): { code?: string } => {
    const code = s["code"];
    return typeof code === "string" && code.length <= 12 ? { code } : {};
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Join,
});

type Mode = "new" | "existing";

function Join() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const join = useServerFn(joinClass);
  const signIn = useServerFn(signInStudent);
  const [mode, setMode] = useState<Mode>("new");
  const [code, setCode] = useState((search.code ?? "").toUpperCase());
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => (mode === "new" ? join : signIn)({ data: { code, nickname, password } }),
    onSuccess: (result) => {
      if (result.ok) void navigate({ to: "/play" });
      else setProblem(result.error);
    },
    onError: () => setProblem("حصلت مشكلة في الاتصال. جرّب تاني."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = credentialsProblem(code, nickname, password, mode === "new");
    setProblem(found);
    if (!found) submit.mutate();
  };

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => {
        setMode(value);
        setProblem(null);
      }}
      className={
        mode === value
          ? "h-12 rounded-full bg-primary font-black text-primary-foreground"
          : "h-12 rounded-full font-bold hover:bg-accent"
      }
    >
      {label}
    </button>
  );
  const field = "h-14 rounded-2xl text-lg";

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <SpaceBackground />
      <main>
        <div className="flex items-end gap-3">
          <Ghayma className="h-20 w-20 shrink-0" />
          <p className="glass min-w-0 flex-1 rounded-3xl rounded-br-md px-4 py-3 leading-relaxed">
            {mode === "new"
              ? "اختار اسم مستعار يعجبك — بلاش اسمك الحقيقي — وكلمة سر تفتكرها."
              : "أهلاً بيك تاني! اكتب نفس الاسم وكلمة السر."}
          </p>
        </div>

        <form onSubmit={onSubmit} className="glass mt-4 space-y-4 rounded-3xl p-5" noValidate>
          <h1 className="text-2xl font-black">دخول الطالب</h1>
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full border border-border p-1">
            {tab("new", "أول مرة")}
            {tab("existing", "عندي حساب")}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="code">كود الفصل</Label>
            <Input
              id="code"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
              className={`${field} text-center font-black tracking-[0.4em]`}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABC123"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nickname">الاسم المستعار</Label>
            <Input
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className={field}
              maxLength={20}
              autoComplete="username"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pin">كلمة السر</Label>
            <Input
              id="pin"
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${field} text-center`}
              maxLength={40}
              autoComplete={mode === "new" ? "new-password" : "current-password"}
            />
            {mode === "new" && (
              <p className="text-sm text-muted-foreground">8 خانات على الأقل (حروف أو أرقام). لو نسيتها، معلمك يديك واحدة جديدة.</p>
            )}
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
            {submit.isPending ? "لحظة..." : mode === "new" ? "انضم للفصل" : "ادخل"}
          </button>
        </form>
        <Link to="/" className="mt-4 block text-center text-sm text-muted-foreground underline">
          رجوع
        </Link>
      </main>
    </div>
  );
}
