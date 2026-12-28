import shop from "@/data/shop.json";

// Deterministic star field (no Math.random: the server and browser must draw the same sky).
const STARS = Array.from({ length: 70 }, (_, i) => {
  const a = (i * 9301 + 49297) % 233280;
  const b = (i * 4721 + 1013) % 9973;
  return {
    left: (a / 233280) * 100,
    top: (b / 9973) * 78,
    size: 1 + (i % 3),
    delay: (i % 7) * 0.5,
  };
});

/** Sky gradient of a bought theme, darkened so white text and the neon colors stay readable. */
function themeGradient(themeId: string | null | undefined): string | undefined {
  const item = shop.items.find((i) => i.id === themeId);
  if (!item || !("from" in item) || !("to" in item)) return undefined;
  const dim = (color: string) => `color-mix(in oklab, ${color} 50%, var(--background))`;
  return `linear-gradient(180deg, ${dim(item.from)}, ${dim(item.to)})`;
}

interface Props {
  /** Shop item id of the background the student wears; without it, the default space sky. */
  theme?: string | null;
}

export function SpaceBackground({ theme }: Props) {
  const backgroundImage = themeGradient(theme);
  return (
    <div
      aria-hidden
      data-testid="app-background"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-space"
      style={backgroundImage ? { backgroundImage } : undefined}
    >
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-foreground animate-twinkle"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
      <span className="absolute right-[8%] top-[6%] h-0.5 w-24 rounded-full bg-linear-to-l from-foreground to-transparent animate-shoot" />
      <span
        className="absolute right-[40%] top-[2%] h-0.5 w-16 rounded-full bg-linear-to-l from-primary to-transparent animate-shoot"
        style={{ animationDelay: "4.5s" }}
      />
      {/* soft clouds near the ground */}
      <div className="absolute -bottom-24 -left-20 h-64 w-96 rounded-full bg-layer-tropo/20 blur-3xl" />
      <div className="absolute -bottom-32 right-0 h-72 w-[28rem] rounded-full bg-layer-strato/15 blur-3xl" />
      <div className="absolute top-1/3 -right-24 h-64 w-64 rounded-full bg-layer-thermo/15 blur-3xl" />
    </div>
  );
}
