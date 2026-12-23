import { RATINGS } from "@/lib/rating";
import type { Assessment } from "@/lib/weather";

const W = 400, H = 130;
const day = (d: string) => new Date(`${d}T12:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });

/** The index over the past 90 days (solid) and the next five (dashed). */
export default function Trend({ data }: { data: Assessment }) {
  const past = data.history, ahead = data.days.slice(1).map((d) => d.fwi), n = past.length + ahead.length - 1;
  const top = Math.max(25, ...past, ...ahead) * 1.12;
  const x = (i: number) => (i / n) * W, y = (v: number) => H - (v / top) * H;
  const line = (v: number[], from: number) => v.map((p, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)} ${y(p).toFixed(1)}`).join("");
  const first = new Date(Date.parse(`${data.today.date}T12:00Z`) - (past.length - 1) * 864e5).toISOString().slice(0, 10), now = past.length - 1;
  const bands = RATINGS.slice(1).filter((r) => r.from < top);
  return (
    <figure className="trend">
      <figcaption>Index over the last {past.length} days and next {ahead.length}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Index from ${day(first)} to ${day(data.days.at(-1)!.date)}. Lowest ${Math.min(...past)}, highest ${Math.max(...past)}, today ${data.today.fwi}.`}>
        {bands.map((r) => <line key={r.id} className={r.id} x1="0" x2={W} y1={y(r.from)} y2={y(r.from)} />)}
        <path className="area" d={`${line(past, 0)}L${x(now)} ${H}L0 ${H}Z`} />
        <path className="past" d={line(past, 0)} />
        <path className="ahead" d={line([past[now], ...ahead], now)} />
        {bands.map((r) => <text key={r.id} className={r.id} x="0" y={y(r.from) - 4}>{r.label}</text>)}
        <circle cx={x(now)} cy={y(past[now])} r="4" />
      </svg>
      <div className="ends"><span>{day(first)}</span><span>Today</span></div>
    </figure>
  );
}
