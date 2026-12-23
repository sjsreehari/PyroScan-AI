import { needle, RATINGS, ratingById, type RatingId } from "@/lib/rating";

const at = (t: number, r: number) => {
  const a = Math.PI * (1 - t);
  return `${(160 + r * Math.cos(a)).toFixed(1)} ${(160 - r * Math.sin(a)).toFixed(1)}`;
};

/** The half-round danger board that stands at forest entrances. */
export default function DangerSign({ fwi, rating }: { fwi: number | null; rating: RatingId | null }) {
  const label = rating ? ratingById(rating).label : null;
  const turn = fwi === null ? -90 : needle(fwi) * 180 - 90;
  return (
    <svg className="sign" viewBox="0 0 320 178" role="img" aria-label={label ? `Fire danger: ${label}, index ${fwi}` : "Waiting for the rating"}>
      {RATINGS.map((r, i) => {
        const a = i / 5, b = (i + 1) / 5;
        return <path key={r.id} className={`wedge ${r.id}`} d={`M${at(a, 150)}A150 150 0 0 1 ${at(b, 150)}L${at(b, 62)}A62 62 0 0 0 ${at(a, 62)}Z`} />;
      })}
      {RATINGS.map((r, i) => {
        const [x, y] = at((i + 0.5) / 5, 118).split(" ");
        return <text key={r.id} className={`wlabel ${r.id}`} x={x} y={y} transform={`rotate(${(i + 0.5) * 36 - 90} ${x} ${y})`}>
          {r.label.split(" ").map((w, j, all) => <tspan key={w} x={x} dy={j ? 15 : all.length > 1 ? -7 : 0}>{w}</tspan>)}
        </text>;
      })}
      <g className="needle" style={{ transform: `rotate(${turn}deg)` }}><path d="M152 160 160 78l8 82Z" /></g>
      <circle className="pin" cx="160" cy="160" r="13" />
    </svg>
  );
}
