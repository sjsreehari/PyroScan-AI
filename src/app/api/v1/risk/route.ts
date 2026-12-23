import type { NextRequest } from "next/server";
import { firesNear, getFires } from "@/lib/fires";
import { cached, failed } from "@/lib/http";
import { ratingById } from "@/lib/rating";
import { assessPoints } from "@/lib/weather";

export const maxDuration = 60;

const read = (v: string | null, max: number) => {
  const n = v?.trim() ? Number(v) : NaN;
  return Math.abs(n) <= max ? Math.round(n * 100) / 100 : null;
};

export async function GET(req: NextRequest) {
  const lat = read(req.nextUrl.searchParams.get("lat"), 90), lon = read(req.nextUrl.searchParams.get("lon"), 180);
  if (lat === null || lon === null) return failed(400, "Give lat (-90 to 90) and lon (-180 to 180), for example /api/v1/risk?lat=8.52&lon=76.94");
  try {
    const [[weather], fires] = await Promise.all([assessPoints([{ lat, lon }], { cache: "no-store" }), getFires().catch(() => null)]);
    return cached({ lat, lon, prediction: ratingById(weather.today.rating).label, firesWithin100km: fires && firesNear(fires.cells, lat, lon), ...weather }, 3600);
  } catch (e) {
    console.error("risk", e);
    return failed(503, "The weather service isn't answering. Try again in a few minutes.");
  }
}
