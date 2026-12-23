import { cn } from "@/lib/utils";

/** "غيمة" — the little cloud robot helper. */
export function Ghayma({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 104" className={cn("animate-floaty", className)} role="img" aria-label="غيمة">
      <defs>
        <linearGradient id="gh-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--foreground)" />
          <stop offset="1" stopColor="var(--layer-tropo)" />
        </linearGradient>
      </defs>
      <line x1="62" y1="14" x2="62" y2="4" stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="62" cy="5" r="5" fill="var(--warm)" />
      <g fill="url(#gh-body)">
        <circle cx="36" cy="58" r="24" />
        <circle cx="64" cy="44" r="30" />
        <circle cx="90" cy="60" r="20" />
        <rect x="18" y="58" width="88" height="28" rx="14" />
      </g>
      <rect x="34" y="46" width="54" height="30" rx="14" fill="var(--background)" />
      <circle cx="50" cy="59" r="5.5" fill="var(--primary)" />
      <circle cx="72" cy="59" r="5.5" fill="var(--primary)" />
      <circle cx="51.5" cy="57.5" r="1.8" fill="var(--foreground)" />
      <circle cx="73.5" cy="57.5" r="1.8" fill="var(--foreground)" />
      <path d="M54 68 Q61 73 68 68" stroke="var(--primary)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <rect x="6" y="62" width="14" height="8" rx="4" fill="var(--primary)" />
      <rect x="102" y="62" width="14" height="8" rx="4" fill="var(--primary)" />
      <rect x="42" y="88" width="10" height="10" rx="5" fill="var(--primary-glow)" />
      <rect x="70" y="88" width="10" height="10" rx="5" fill="var(--primary-glow)" />
    </svg>
  );
}

export function GhaymaSays({ message, anchorRef }: { message: string; anchorRef?: React.Ref<HTMLElement> }) {
  return (
    <section ref={anchorRef} className="flex scroll-mt-20 items-end gap-3">
      <Ghayma className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
      <div
        key={message}
        aria-live="polite"
        className="glass animate-pop relative min-w-0 flex-1 rounded-3xl rounded-br-md px-4 py-3 text-base leading-relaxed sm:text-lg"
      >
        <p className="mb-0.5 text-xs font-bold text-muted-foreground">غيمة</p>
        <p>{message}</p>
      </div>
    </section>
  );
}
