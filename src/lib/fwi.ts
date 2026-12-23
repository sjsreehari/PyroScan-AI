// The Canadian Forest Fire Weather Index System.
// Equations: Van Wagner & Pickett (1985), Forestry Technical Report 33.
// Day-length tables for other latitudes follow the Canadian Forest Service's cffdrs package.

export type Noon = { temp: number; rh: number; wind: number; rain: number; month: number };
export type Codes = { ffmc: number; dmc: number; dc: number };
export type Fwi = Codes & { isi: number; bui: number; fwi: number };

/** Standard spring start-up values, also used after snow has melted. */
export const START: Codes = { ffmc: 85, dmc: 6, dc: 15 };

const DMC_NORTH = [6.5, 7.5, 9, 12.8, 13.9, 13.9, 12.4, 10.9, 9.4, 8, 7, 6];
const DMC_NORTH_TROPIC = [7.9, 8.4, 8.9, 9.5, 9.9, 10.2, 10.1, 9.7, 9.1, 8.6, 8.1, 7.8];
const DMC_SOUTH_TROPIC = [10.1, 9.6, 9.1, 8.5, 8.1, 7.8, 7.9, 8.3, 8.9, 9.4, 9.9, 10.2];
const DMC_SOUTH = [11.5, 10.5, 9.2, 7.9, 6.8, 6.2, 6.5, 7.4, 8.7, 10, 11.2, 11.8];
const DC_NORTH = [-1.6, -1.6, -1.6, 0.9, 3.8, 5.8, 6.4, 5, 2.4, 0.4, -1.6, -1.6];
const DC_SOUTH = [6.4, 5, 2.4, 0.4, -1.6, -1.6, -1.6, -1.6, -1.6, 0.9, 3.8, 5.8];

function dmcDay(lat: number, month: number) {
  if (lat > 30) return DMC_NORTH[month - 1];
  if (lat > 10) return DMC_NORTH_TROPIC[month - 1];
  if (lat > -10) return 9;
  if (lat > -30) return DMC_SOUTH_TROPIC[month - 1];
  return DMC_SOUTH[month - 1];
}

function dcDay(lat: number, month: number) {
  if (lat > 20) return DC_NORTH[month - 1];
  if (lat > -20) return 1.4;
  return DC_SOUTH[month - 1];
}

function nextFfmc({ temp, rh, wind, rain }: Noon, prev: number) {
  let m = (147.2 * (101 - prev)) / (59.5 + prev);
  if (rain > 0.5) {
    const r = rain - 0.5;
    const wet = 42.5 * r * Math.exp(-100 / (251 - m)) * (1 - Math.exp(-6.93 / r));
    m += wet + (m > 150 ? 0.0015 * (m - 150) ** 2 * Math.sqrt(r) : 0);
    m = Math.min(m, 250);
  }
  const heat = 0.18 * (21.1 - temp) * (1 - Math.exp(-0.115 * rh));
  const ed = 0.942 * rh ** 0.679 + 11 * Math.exp((rh - 100) / 10) + heat;
  const ew = 0.618 * rh ** 0.753 + 10 * Math.exp((rh - 100) / 10) + heat;
  if (m > ed) {
    const k = 0.424 * (1 - (rh / 100) ** 1.7) + 0.0694 * Math.sqrt(wind) * (1 - (rh / 100) ** 8);
    m = ed + (m - ed) * 10 ** (-k * 0.581 * Math.exp(0.0365 * temp));
  } else if (m < ew) {
    const dry = (100 - rh) / 100;
    const k = 0.424 * (1 - dry ** 1.7) + 0.0694 * Math.sqrt(wind) * (1 - dry ** 8);
    m = ew - (ew - m) * 10 ** (-k * 0.581 * Math.exp(0.0365 * temp));
  }
  return Math.min(101, Math.max(0, (59.5 * (250 - m)) / (147.2 + m)));
}

function nextDmc({ temp, rh, rain, month }: Noon, prev: number, lat: number) {
  let p = prev;
  if (rain > 1.5) {
    const re = 0.92 * rain - 1.27;
    const mo = 20 + Math.exp(5.6348 - prev / 43.43);
    const b = prev <= 33 ? 100 / (0.5 + 0.3 * prev) : prev <= 65 ? 14 - 1.3 * Math.log(prev) : 6.2 * Math.log(prev) - 17.2;
    const mr = mo + (1000 * re) / (48.77 + b * re);
    p = Math.max(0, 244.72 - 43.43 * Math.log(mr - 20));
  }
  return p + 100 * 1.894 * (Math.max(temp, -1.1) + 1.1) * (100 - rh) * dmcDay(lat, month) * 1e-6;
}

function nextDc({ temp, rain, month }: Noon, prev: number, lat: number) {
  let d = prev;
  if (rain > 2.8) {
    const q = 800 * Math.exp(-prev / 400) + 3.937 * (0.83 * rain - 1.27);
    d = Math.max(0, 400 * Math.log(800 / q));
  }
  return d + Math.max(0, 0.36 * (Math.max(temp, -2.8) + 2.8) + dcDay(lat, month)) / 2;
}

/** One day of the system: yesterday's fuel moisture codes plus today's noon weather. */
export function step(day: Noon, prev: Codes, lat: number): Fwi {
  const n = { ...day, rh: Math.min(100, Math.max(0, day.rh)) };
  const ffmc = nextFfmc(n, prev.ffmc), dmc = nextDmc(n, prev.dmc, lat), dc = nextDc(n, prev.dc, lat);
  const m = (147.2 * (101 - ffmc)) / (59.5 + ffmc);
  const isi = 0.208 * Math.exp(0.05039 * n.wind) * 91.9 * Math.exp(-0.1386 * m) * (1 + m ** 5.31 / 4.93e7);
  const bui = dmc === 0 && dc === 0 ? 0
    : dmc <= 0.4 * dc ? (0.8 * dmc * dc) / (dmc + 0.4 * dc)
    : Math.max(0, dmc - (1 - (0.8 * dc) / (dmc + 0.4 * dc)) * (0.92 + (0.0114 * dmc) ** 1.7));
  const fd = bui <= 80 ? 0.626 * bui ** 0.809 + 2 : 1000 / (25 + 108.64 * Math.exp(-0.023 * bui));
  const b = 0.1 * isi * fd;
  return { ffmc, dmc, dc, isi, bui, fwi: b > 1 ? Math.exp(2.72 * (0.434 * Math.log(b)) ** 0.647) : b };
}
