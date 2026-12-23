import { START, step, type Codes, type Fwi, type Noon } from "./fwi";
import { ratingOf, type RatingId } from "./rating";

export const PAST_DAYS = 90;
export const FORECAST_DAYS = 6;
const SNOW_M = 0.02;

export type Day = { date: string; fwi: number; rating: RatingId; snow: boolean; temp: number; rh: number; wind: number; rain: number };
export type Assessment = { today: Day; days: Day[]; codes: Omit<Fwi, "fwi">; dryDays: number; reason: string; /** Index for each past day, oldest first, ending today. */ history: number[] };

export type Hourly = {
  utc_offset_seconds: number;
  hourly: {
    time: string[];
    temperature_2m: (number | null)[];
    relative_humidity_2m: (number | null)[];
    wind_speed_10m: (number | null)[];
    precipitation: (number | null)[];
    snow_depth: (number | null)[];
  };
};

export function weatherUrl(points: { lat: number; lon: number }[]) {
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(","),
    longitude: points.map((p) => p.lon.toFixed(4)).join(","),
    hourly: "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,snow_depth",
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    timezone: "auto",
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

type NoonDay = Noon & { date: string; snow: boolean };

/** Noon readings, each with the rain of the 24 hours before it. */
export function noons({ hourly: h }: Hourly): NoonDay[] {
  const out: NoonDay[] = [];
  h.time.forEach((t, i) => {
    if (!t.endsWith("T12:00") || i < 12) return;
    const temp = h.temperature_2m[i], rh = h.relative_humidity_2m[i], wind = h.wind_speed_10m[i];
    if (temp == null || rh == null || wind == null) return;
    const rain = h.precipitation.slice(Math.max(0, i - 23), i + 1).reduce<number>((a, b) => a + (b ?? 0), 0);
    out.push({ date: t.slice(0, 10), month: Number(t.slice(5, 7)), temp, rh, wind, rain, snow: (h.snow_depth[i] ?? 0) >= SNOW_M });
  });
  return out;
}

export function assess(data: Hourly, lat: number, now = new Date()): Assessment {
  const today = new Date(now.getTime() + data.utc_offset_seconds * 1000).toISOString().slice(0, 10);
  let codes: Codes = START, last: Fwi | undefined, dry = 0, dryDays = 0;
  const days: Day[] = [], history: number[] = [];
  for (const n of noons(data)) {
    let fwi = 0;
    if (n.snow) codes = START; // fuel under snow does not dry; start afresh when it melts
    else {
      const r = step(n, codes, lat);
      codes = r;
      fwi = r.fwi;
      if (n.date <= today) last = r;
    }
    if (n.date <= today) history.push(round(fwi));
    dry = n.rain < 1 ? dry + 1 : 0;
    if (n.date <= today) dryDays = dry;
    if (n.date >= today) days.push({ date: n.date, fwi: round(fwi), rating: ratingOf(fwi).id, snow: n.snow, temp: round(n.temp), rh: Math.round(n.rh), wind: Math.round(n.wind), rain: round(n.rain) });
  }
  if (days[0]?.date !== today) throw new Error("The weather data has no reading for today");
  const c = days[0].snow || !last ? { ...START, isi: 0, bui: 0 } : last;
  return {
    today: days[0],
    days: days.slice(0, FORECAST_DAYS),
    codes: { ffmc: round(c.ffmc), dmc: round(c.dmc), dc: round(c.dc), isi: round(c.isi), bui: round(c.bui) },
    dryDays,
    history,
    reason: explain(days[0], dryDays, c.dc),
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Plain words for what is pushing the rating up or holding it down. */
export function explain(d: Day, dryDays: number, dc: number): string {
  if (d.snow) return "Snow is covering the ground, so forest fuel can't dry out or carry a fire.";
  const up: string[] = [], down: string[] = [];
  if (d.temp >= 28) up.push(`heat (${d.temp} °C at noon)`);
  if (d.temp <= 10) down.push(`cool air (${d.temp} °C at noon)`);
  if (d.rh <= 35) up.push(`dry air (${d.rh}% humidity)`);
  if (d.rh >= 65) down.push(`damp air (${d.rh}% humidity)`);
  if (d.wind >= 20) up.push(`wind (${d.wind} km/h)`);
  if (d.rain >= 1.5) down.push(`recent rain (${d.rain} mm in 24 hours)`);
  else if (dryDays >= 7) up.push(dryDays >= PAST_DAYS - 2 ? "about three months without real rain" : `${dryDays} days without real rain`);
  if (dc >= 300) up.push("deep drought in the soil");
  const list = (a: string[]) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
  const parts = [up.length && `Raised by ${list(up)}.`, down.length && `Held down by ${list(down)}.`].filter(Boolean);
  return parts.join(" ") || "Ordinary conditions: no single factor stands out today.";
}

/** Works on the server and in the browser. */
export async function assessPoints(points: { lat: number; lon: number }[], init?: RequestInit): Promise<Assessment[]> {
  const res = await fetch(weatherUrl(points), { ...init, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  const body = (await res.json()) as Hourly | Hourly[];
  const list = Array.isArray(body) ? body : [body];
  if (list.length !== points.length) throw new Error("Open-Meteo returned the wrong number of places");
  return list.map((d, i) => assess(d, points[i].lat));
}
