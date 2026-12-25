import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { createFileRoute, Link, redirect, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { GraduationCap, Rocket } from "lucide-react";
import { useState } from "react";
import { Ghayma } from "@/components/game/Ghayma";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import settings from "@/data/settings.json";
import { lovable } from "@/integrations/lovable-client";
import { hasStudentSession } from "@/lib/student.functions";

const TITLE = "رحلة الغلاف — العب واتعلم وحدة الغلاف الجوي";
const DESCRIPTION =
  "لعبة تعليمية لطلاب أولى ثانوي: جاوب أسئلة الغلاف الجوي، اجمع نقاط، واطلع من طبقة لطبقة مع غيمة.";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => {
    const error = s["error"];
    const description = s["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  loader: async () => {
    if (await hasStudentSession()) throw redirect({ to: "/play" });
    return null;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: Welcome,
});

function Welcome() {
  const router = useRouter();
  const search = Route.useSearch();
  const { data: session } = lovable.auth.useSession();
  const [authError, setAuthError] = useState<string | null>(null);
  const onSignedIn = () => {
    void router.invalidate();
  };
  const signInFailed = search.error !== undefined;

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-10">
      <SpaceBackground />
      <main className="space-y-6">
        <div className="text-center">
          <Ghayma className="mx-auto h-32 w-32" />
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">{settings.appName}</h1>
          <p className="mx-auto mt-3 max-w-md text-lg leading-relaxed text-muted-foreground">
            أهلاً! أنا غيمة. جاوب أسئلة الغلاف الجوي، اجمع نقاط، واطلع معايا من طبقة لطبقة.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="glass animate-rise rounded-3xl p-6" aria-labelledby="student-title">
            <Rocket className="h-9 w-9 text-primary" aria-hidden />
            <h2 id="student-title" className="mt-3 text-2xl font-black">
              أنا طالب
            </h2>
            <p className="mt-1 text-muted-foreground">
              ادخل بكود الفصل من معلمك واسم مستعار وكلمة سر. مش محتاج إيميل ولا أي بيانات شخصية.
            </p>
            <Link
              to="/join"
              className="btn-neon mt-5 flex h-14 items-center justify-center rounded-full text-lg font-black"
            >
              يلا نبدأ
            </Link>
          </section>

          <section
            className="glass animate-rise rounded-3xl p-6"
            style={{ animationDelay: "80ms" }}
            aria-labelledby="teacher-title"
          >
            <GraduationCap className="h-9 w-9 text-warm" aria-hidden />
            <h2 id="teacher-title" className="mt-3 text-2xl font-black">
              أنا معلم
            </h2>
            <p className="mt-1 text-muted-foreground">
              اعمل فصولك، ادي الطلاب كود الفصل، وتابع تقدمهم ووزّع الجوايز.
            </p>
            {session ? (
              <Link
                to="/teacher"
                className="btn-neon mt-5 flex h-14 items-center justify-center rounded-full text-lg font-black"
              >
                لوحة المعلم
              </Link>
            ) : (
              <div className="mt-5 grid gap-3">
                <SignInButton
                  client={lovable.auth}
                  callbackURL="/teacher"
                  errorCallbackURL="/"
                  locale="ar"
                  onSignedIn={onSignedIn}
                  onError={(e) => setAuthError(e.message)}
                >
                  <button type="button" className="btn-neon h-14 rounded-full text-lg font-black">
                    دخول المعلم
                  </button>
                </SignInButton>
                <SignUpButton
                  client={lovable.auth}
                  callbackURL="/teacher"
                  errorCallbackURL="/"
                  locale="ar"
                  onSignedIn={onSignedIn}
                  onError={(e) => setAuthError(e.message)}
                >
                  <button
                    type="button"
                    className="h-14 rounded-full border border-border text-lg font-bold hover:bg-accent"
                  >
                    حساب معلم جديد
                  </button>
                </SignUpButton>
              </div>
            )}
            {(authError ?? signInFailed) && (
              <p role="alert" className="mt-3 rounded-2xl bg-destructive/15 p-3 text-sm">
                تسجيل الدخول ما كملش. {authError ?? search.error_description ?? ""} جرّب تاني.
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
