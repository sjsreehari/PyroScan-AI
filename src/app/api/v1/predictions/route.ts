import { firesNear, getFires } from "@/lib/fires";
import { cached, failed } from "@/lib/http";
import { ratingById } from "@/lib/rating";
import { REGIONS } from "@/lib/regions";
import { assessPoints } from "@/lib/weather";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  let ms = 0;
  try {
    const [weather, fires] = await Promise.all([assessPoints(REGIONS, { cache: "no-store" }).then((w) => { ms = Date.now() - start; return w; }), getFires().catch(() => null)]);
    return cached({
      generated: new Date().toISOString(),
      weather: { ms, places: REGIONS.length, days: weather[0].history.length },
      regions: REGIONS.map((r, i) => ({
        ...r,
        prediction: ratingById(weather[i].today.rating).label,
        firesWithin100km: fires && firesNear(fires.cells, r.lat, r.lon),
        ...weather[i],
      })),
    }, 3600);
  } catch (e) {
    console.error("predictions", e);
    return failed(503, "The weather service isn't answering. Try again in a few minutes.");
  }
}
