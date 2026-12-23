import { getFires } from "@/lib/fires";
import { cached, failed } from "@/lib/http";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return cached(await getFires(), 1800);
  } catch (e) {
    console.error("fires", e);
    return failed(503, "NASA's fire feed isn't answering. Try again in a few minutes.");
  }
}
