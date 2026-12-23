import { describe, expect, it } from "vitest";
import { START, step } from "@/lib/fwi";

// The first two days of the worked example published with the system (Van Wagner & Pickett 1985).
describe("Fire Weather Index", () => {
  const one = step({ temp: 17, rh: 42, wind: 25, rain: 0, month: 4 }, START, 46);
  const two = step({ temp: 20, rh: 21, wind: 25, rain: 2.4, month: 4 }, one, 46);
  it("matches day 1", () => {
    expect(one.ffmc).toBeCloseTo(87.7, 1);
    expect(one.dmc).toBeCloseTo(8.5, 1);
    expect(one.dc).toBeCloseTo(19.0, 1);
    expect(one.isi).toBeCloseTo(10.9, 1);
    expect(one.bui).toBeCloseTo(8.5, 1);
    expect(one.fwi).toBeCloseTo(10.1, 1);
  });
  it("matches day 2, with rain", () => {
    expect(two.ffmc).toBeCloseTo(86.2, 1);
    expect(two.dmc).toBeCloseTo(10.4, 1);
    expect(two.dc).toBeCloseTo(23.6, 1);
    expect(two.isi).toBeCloseTo(8.8, 1);
    expect(two.bui).toBeCloseTo(10.4, 1);
    expect(two.fwi).toBeCloseTo(9.3, 1);
  });
  it("stays finite at the edges", () => {
    for (const rh of [0, 100, 104]) for (const temp of [-40, 50]) for (const rain of [0, 200]) {
      const r = step({ temp, rh, wind: 0, rain, month: 1 }, { ffmc: 0, dmc: 0, dc: 0 }, -40);
      for (const v of Object.values(r)) expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
  });
});
