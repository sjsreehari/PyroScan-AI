// Thresholds are those published by the European Forest Fire Information System
// (EFFIS). Its two lowest classes share the "Low" band here.
export const RATINGS = [
  { id: "low", label: "Low", from: 0 },
  { id: "moderate", label: "Moderate", from: 11.2 },
  { id: "high", label: "High", from: 21.3 },
  { id: "very-high", label: "Very high", from: 38 },
  { id: "extreme", label: "Extreme", from: 50 },
] as const;

export type Rating = (typeof RATINGS)[number];
export type RatingId = Rating["id"];

export const ratingOf = (fwi: number): Rating => RATINGS.findLast((r) => fwi >= r.from) ?? RATINGS[0];
export const ratingById = (id: RatingId): Rating => RATINGS.find((r) => r.id === id)!;

/** Where the needle sits, 0 to 1, moving evenly through each of the five bands. */
export function needle(fwi: number): number {
  const i = RATINGS.indexOf(ratingOf(fwi));
  const from = RATINGS[i].from, to = RATINGS[i + 1]?.from ?? 80;
  return (i + Math.min(1, Math.max(0, (fwi - from) / (to - from)))) / RATINGS.length;
}
