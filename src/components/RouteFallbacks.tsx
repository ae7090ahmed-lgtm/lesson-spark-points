import { Link, useRouter } from "@tanstack/react-router";

export function RouteProblem({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 text-center">
      <div>
        <h1 className="text-xl font-black">الصفحة ما اتفتحتش</h1>
        <p className="mt-2 text-muted-foreground">حصلت مشكلة. جرّب تاني.</p>
        <button
          type="button"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
          className="btn-neon mt-5 h-12 rounded-full px-6 font-black"
        >
          جرّب تاني
        </button>
      </div>
    </div>
  );
}

export function RouteMissing() {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 text-center">
      <div>
        <h1 className="text-xl font-black">الصفحة مش موجودة</h1>
        <Link to="/" className="btn-neon mt-5 inline-flex h-12 items-center rounded-full px-6 font-black">
          الرئيسية
        </Link>
      </div>
    </div>
  );
}
