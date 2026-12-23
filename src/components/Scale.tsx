import { needle, RATINGS, type RatingId } from "@/lib/rating";

/** The five danger bands with a marker at today's index. */
export default function Scale({ fwi, rating }: { fwi: number | null; rating: RatingId | null }) {
  return (
    <div className="scale" aria-hidden="true">
      <div className="scale-bar">
        {RATINGS.map((r) => <i key={r.id} className={`${r.id} ${r.id === rating ? "on" : ""}`} />)}
        {fwi !== null && <b style={{ left: `${needle(fwi) * 100}%` }} />}
      </div>
      <div className="scale-ends">{RATINGS.map((r, i) => <span key={r.id}>{i ? <em>{r.from}</em> : null}{r.label}</span>)}</div>
    </div>
  );
}
