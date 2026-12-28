import { createFileRoute, redirect, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ActivityShell } from "@/components/game/ActivityShell";
import { StudentCard } from "@/components/game/StudentCard";
import { RouteMissing, RouteProblem } from "@/components/RouteFallbacks";
import shop from "@/data/shop.json";
import type { ActivityState } from "@/lib/activity-types";
import { buyShopItem, getActivityState, wearItem } from "@/lib/activity.functions";
import { getLevelInfo } from "@/lib/levels";
import { openStudentHome } from "@/lib/student.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/shop")({
  loader: async () => {
    const [home, state] = await Promise.all([openStudentHome(), getActivityState()]);
    if (!home || !state) throw redirect({ to: "/" });
    return { home, state };
  },
  head: () => ({
    meta: [{ title: "المتجر — رحلة الغلاف" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: ({ reset }: ErrorComponentProps) => <RouteProblem reset={reset} />,
  notFoundComponent: () => <RouteMissing />,
  component: ShopPage,
});

const CATEGORIES = Object.keys(shop.categoryLabels) as (keyof typeof shop.categoryLabels)[];
const WEARABLE = ["title", "frame", "skin", "theme"];

function ShopPage() {
  const { home, state: first } = Route.useLoaderData();
  const router = useRouter();
  const buy = useServerFn(buyShopItem);
  const wear = useServerFn(wearItem);
  const [state, setState] = useState<ActivityState>(first);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "اصرف نقاطك على اللي نفسك فيه! أول حاجة رخيصة علشان تبدأ. 🛍️",
  );
  const level = getLevelInfo(state.points);

  const run = async (call: () => ReturnType<typeof buy>) => {
    setBusy(true);
    try {
      const res = await call();
      if (!res.ok) setMessage(res.error);
      else {
        setState(res.state);
        setMessage(res.reply.text);
        // Pages visited earlier must reload, or they would show the old background first.
        router.clearCache();
      }
    } catch {
      setMessage("حصلت مشكلة. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActivityShell
      title="المتجر"
      points={state.points}
      streakDays={home.streakDays}
      theme={state.equipped["theme"] ?? null}
      message={message}
    >
      <StudentCard
        nickname={home.nickname}
        levelTitle={level.current.title}
        points={state.points}
        equipped={state.equipped}
      />
      {CATEGORIES.map((category) => (
        <section key={category} aria-labelledby={`cat-${category}`} className="space-y-3">
          <h2 id={`cat-${category}`} className="text-lg font-black">
            {shop.categoryLabels[category]}
          </h2>
          <ul className="space-y-3">
            {shop.items
              .filter((i) => i.category === category)
              .map((item) => {
                const owned = state.owned.includes(item.id);
                const worn = state.equipped[item.category] === item.id;
                const lockedByLevel = level.index < item.minLevel;
                const poor = state.points < item.price;
                const wearable = WEARABLE.includes(item.category);
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "glass flex items-center gap-3 rounded-2xl p-4",
                      worn && "border-2 border-success",
                    )}
                  >
                    <span className="text-3xl" aria-hidden>
                      {item.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-black">{item.name}</p>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                      {lockedByLevel && (
                        <p className="text-sm font-bold text-warm">
                          محتاج مستوى أعلى (المستوى {item.minLevel + 1})
                        </p>
                      )}
                    </div>
                    {owned && wearable ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(() =>
                            wear({
                              data: { itemId: worn ? null : item.id, category: item.category },
                            }),
                          )
                        }
                        className="glass h-11 shrink-0 rounded-full px-4 font-bold"
                      >
                        {worn ? "شيلها" : "البسها"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || poor || lockedByLevel}
                        onClick={() => void run(() => buy({ data: { itemId: item.id } }))}
                        className="btn-neon h-11 shrink-0 rounded-full px-4 font-black disabled:opacity-50"
                      >
                        {item.price} ⭐
                      </button>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </ActivityShell>
  );
}
