import shop from "@/data/shop.json";

type Item = (typeof shop.items)[number];

interface Props {
  nickname: string;
  levelTitle: string;
  points: number;
  equipped: Record<string, string>;
}

const find = (id: string | undefined): Item | undefined => shop.items.find((i) => i.id === id);

/** The student's card: shows the skin, title, frame and background they bought. */
export function StudentCard({ nickname, levelTitle, points, equipped }: Props) {
  const skin = find(equipped["skin"]);
  const title = find(equipped["title"]);
  const frame = find(equipped["frame"]);
  const theme = find(equipped["theme"]);
  const from = theme && "from" in theme ? theme.from : "#1e1b4b";
  const to = theme && "to" in theme ? theme.to : "#312e81";
  const ring = frame && "color" in frame ? frame.color : "transparent";
  return (
    <div
      className="flex items-center gap-4 rounded-3xl p-4"
      style={{
        background: `linear-gradient(135deg, ${from}, ${to})`,
        boxShadow: `0 0 0 4px ${ring}`,
      }}
    >
      <span
        className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white/15 text-4xl"
        aria-hidden
      >
        {skin?.emoji ?? "☁️"}
      </span>
      <div className="min-w-0 text-white">
        <p className="truncate text-lg font-black">{nickname}</p>
        <p className="truncate text-sm">
          {title ? `${title.emoji} ${title.name}` : levelTitle} · {points} نقطة
        </p>
      </div>
    </div>
  );
}
