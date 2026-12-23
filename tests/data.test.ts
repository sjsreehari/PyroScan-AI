import { describe, expect, it } from "vitest";
import { addCsv, firesNear, type Cell } from "@/lib/fires";
import { needle, ratingOf } from "@/lib/rating";
import { assess, noons, type Hourly } from "@/lib/weather";

export function hourly(from: string, days: number, at: (day: number, hour: number) => Partial<Record<"t" | "rh" | "w" | "p" | "s", number>>): Hourly {
  const h: Hourly["hourly"] = { time: [], temperature_2m: [], relative_humidity_2m: [], wind_speed_10m: [], precipitation: [], snow_depth: [] };
  for (let i = 0; i < days * 24; i++) {
    const v = { t: 30, rh: 25, w: 20, p: 0, s: 0, ...at(Math.floor(i / 24), i % 24) };
    h.time.push(new Date(Date.parse(`${from}T00:00Z`) + i * 3600e3).toISOString().slice(0, 16));
    h.temperature_2m.push(v.t); h.relative_humidity_2m.push(v.rh); h.wind_speed_10m.push(v.w); h.precipitation.push(v.p); h.snow_depth.push(v.s);
  }
  return { utc_offset_seconds: 0, hourly: h };
}

describe("weather", () => {
  const now = new Date("2026-01-31T09:00Z");
  it("counts rain from the 24 hours before noon", () => {
    const n = noons(hourly("2026-01-01", 3, (d, h) => ({ p: d === 0 && h >= 13 ? 1 : 0 })));
    expect(n.map((x) => x.rain)).toEqual([0, 11, 0]);
  });
  it("rates a long hot dry spell far above a wet one", () => {
    const dry = assess(hourly("2026-01-01", 36, () => ({})), -35, now);
    const wet = assess(hourly("2026-01-01", 36, (_, h) => ({ t: 15, rh: 90, w: 5, p: h === 6 ? 10 : 0 })), -35, now);
    expect(dry.today.date).toBe("2026-01-31");
    expect(dry.today.fwi).toBeGreaterThan(38);
    expect(wet.today.fwi).toBeLessThan(1);
    expect(dry.days).toHaveLength(6);
    expect(dry.dryDays).toBe(31);
    expect(dry.history).toHaveLength(31);
    expect(dry.history.at(-1)).toBe(dry.today.fwi);
  });
  it("treats snow cover as no danger", () => {
    const a = assess(hourly("2026-01-01", 36, () => ({ t: -20, s: 0.4 })), 60, now);
    expect(a.today).toMatchObject({ snow: true, fwi: 0, rating: "low" });
  });
  it("uses the place's own date, not the server's", () => {
    const h = hourly("2026-01-01", 36, () => ({}));
    expect(assess({ ...h, utc_offset_seconds: 11 * 3600 }, -35, new Date("2026-01-30T20:00Z")).today.date).toBe("2026-01-31");
  });
});

describe("fires", () => {
  const csv = `latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight
10.10,20.10,330,0.4,0.4,2026-01-30,30,N,nominal,2.0NRT,290,5.5,D
10.12,20.12,340,0.4,0.4,2026-01-30,1312,N,high,2.0NRT,291,12.4,D
10.13,20.13,300,0.4,0.4,2026-01-30,1400,N,low,2.0NRT,280,1,D`;
  it("groups detections and drops low confidence", () => {
    const grid = new Map();
    expect(addCsv(csv, grid)).toEqual({ newest: "2026-01-30T13:12:00Z", rows: 3, kept: 2 });
    expect([...grid.values()]).toEqual([expect.objectContaining({ n: 2, frp: 12.4 })]);
  });
  it("counts within 100 km, across the date line too", () => {
    const cells: Cell[] = [[179.9, 0, 3, 1], [-179.9, 0, 4, 1], [170, 0, 9, 1]];
    expect(firesNear(cells, 0, 180)).toBe(7);
  });
  it("accepts a file with no rows", () => expect(addCsv(csv.split("\n")[0], new Map())).toEqual({ newest: "", rows: 0, kept: 0 }));
  it("rejects a file that isn't the one we know", () => expect(() => addCsv("<html>", new Map())).toThrow());
});

describe("ratings", () => {
  it("uses the published thresholds", () => expect([0, 11.1, 11.2, 21.3, 38, 50, 200].map((n) => ratingOf(n).id)).toEqual(["low", "low", "moderate", "high", "very-high", "extreme", "extreme"]));
  it("keeps the needle on the sign", () => { expect(needle(0)).toBe(0); expect(needle(500)).toBe(1); expect(needle(21.3)).toBeCloseTo(0.4); });
});
