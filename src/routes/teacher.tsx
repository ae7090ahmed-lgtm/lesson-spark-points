import { ManageAccountButton, SignOutButton } from "@lovable.dev/lovable-auth-js";
import { createFileRoute, Link, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { BookOpen, LogOut, School, UserCog } from "lucide-react";
import { useState } from "react";
import { SpaceBackground } from "@/components/game/SpaceBackground";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/teacher")({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "لوحة المعلم — رحلة الغلاف" },
      { name: "description", content: "فصولك وطلابك وتقدمهم في رحلة الغلاف." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeacherLayout,
});

function TeacherLayout() {
  const router = useRouter();
  const { data: session } = lovable.auth.useSession();
  const [error, setError] = useState<string | null>(null);
  const who = session?.user.name ?? session?.user.email ?? "معلم";
  const nav =
    "flex h-11 items-center gap-1.5 rounded-full px-4 font-bold hover:bg-accent data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";
  const ghost =
    "flex h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-bold hover:bg-accent disabled:opacity-60";

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pb-16">
      <SpaceBackground />
      <header className="py-4">
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-3">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/favicon.svg" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="text-lg font-black leading-tight">لوحة المعلم</p>
              <p className="truncate text-sm text-muted-foreground">{who}</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-2" aria-label="لوحة المعلم">
            <Link to="/teacher" activeOptions={{ exact: true }} className={nav}>
              <School className="h-4 w-4" aria-hidden />
              فصولي
            </Link>
            <Link to="/teacher/guide" className={nav}>
              <BookOpen className="h-4 w-4" aria-hidden />
              دليل المعلم
            </Link>
            <ManageAccountButton client={lovable.auth} locale="ar" onError={(e) => setError(e.message)}>
              <button type="button" className={ghost}>
                <UserCog className="h-4 w-4" aria-hidden />
                حسابي
              </button>
            </ManageAccountButton>
            <SignOutButton
              client={lovable.auth}
              callbackURL="/"
              onSignedOut={() => {
                void router.invalidate();
              }}
              onError={(e) => setError(e.message)}
            >
              <button type="button" className={ghost}>
                <LogOut className="h-4 w-4" aria-hidden />
                خروج
              </button>
            </SignOutButton>
          </nav>
        </div>
        {error && (
          <p role="alert" className="mt-2 rounded-2xl bg-destructive/15 p-3 text-sm">
            {error}
          </p>
        )}
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
