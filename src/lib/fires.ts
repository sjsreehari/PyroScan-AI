// NASA FIRMS publishes the last 24 hours of satellite fire detections as open CSV files.
const BASE = "https://firms.modaps.eosdis.nasa.gov/data/active_fire";
const SOURCES = [
  { satellite: "Suomi NPP", url: `${BASE}/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv` },
  { satellite: "NOAA-20", url: `${BASE}/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv` },
  { satellite: "NOAA-21", url: `${BASE}/noaa-21-viirs-c2/csv/J2_VIIRS_C2_Global_24h.csv` },
];

export const RADIUS_KM = 100;
const CELL = 0.25;

/** Mean longitude, mean latitude, number of detections, strongest fire radiative power (MW). */
export type Cell = [lon: number, lat: number, count: number, frp: number];
export type Source = { satellite: string; ok: boolean; rows: number; kept: number; ms: number; newest: string };
export type Fires = { updated: string; fetched: string; sources: Source[]; count: number; cells: Cell[] };

type Bucket = { lon: number; lat: number; n: number; frp: number };

/** Adds one CSV to the grid. Low-confidence detections are left out. */
export function addCsv(csv: string, grid: Map<string, Bucket>) {
  const lines = csv.trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const col = (name: string) => {
    const i = head.indexOf(name);
    if (i < 0) throw new Error(`The fire file has no "${name}" column`);
    return i;
  };
  const [LAT, LON, DATE, TIME, CONF, FRP] = ["latitude", "longitude", "acq_date", "acq_time", "confidence", "frp"].map(col);
  let newest = "", kept = 0;
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(",");
    const lat = Number(c[LAT]), lon = Number(c[LON]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || c[CONF]?.startsWith("l")) continue;
    kept++;
    const key = `${Math.floor(lat / CELL)}:${Math.floor(lon / CELL)}`;
    const b = grid.get(key) ?? { lon: 0, lat: 0, n: 0, frp: 0 };
    b.lon += lon; b.lat += lat; b.n++; b.frp = Math.max(b.frp, Number(c[FRP]) || 0);
    grid.set(key, b);
    const at = `${c[DATE]}T${c[TIME].padStart(4, "0").replace(/(..)(..)/, "$1:$2")}:00Z`;
    if (at > newest) newest = at;
  }
  return { newest, rows: lines.length - 1, kept };
}

async function download(): Promise<Fires> {
  const files = await Promise.all(SOURCES.map(async ({ satellite, url }) => {
    const start = Date.now();
    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`FIRMS answered ${res.status}`);
      return { satellite, csv: await res.text(), ms: Date.now() - start };
    } catch (e) {
      console.error("fires: source failed", satellite, e);
      return { satellite, csv: null, ms: Date.now() - start };
    }
  }));
  const grid = new Map<string, Bucket>();
  const sources = files.map(({ satellite, csv, ms }): Source => {
    const read = csv === null ? { rows: 0, kept: 0, newest: "" } : addCsv(csv, grid);
    // NASA serves a file with only a header when a satellite has sent nothing for a day.
    return { satellite, ok: read.rows > 0, ms, ...read };
  });
  if (!sources.some((s) => s.ok)) throw new Error("No fire data source answered");
  const cells = [...grid.values()].map((b): Cell => [+(b.lon / b.n).toFixed(2), +(b.lat / b.n).toFixed(2), b.n, Math.round(b.frp)]);
  return { updated: sources.map((s) => s.newest).sort().at(-1)!, fetched: new Date().toISOString(), sources, count: sources.reduce((a, s) => a + s.kept, 0), cells };
}

let held: { at: number; data: Promise<Fires> } | undefined;

/** Kept in memory for ten minutes, so the API routes on one server share a download. */
export function getFires(): Promise<Fires> {
  if (!held || Date.now() - held.at > 600_000) {
    const data = download();
    const entry = (held = { at: Date.now(), data });
    data.catch(() => { if (held === entry) held = undefined; });
  }
  return held.data;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Detections within 100 km of a point, to the nearest quarter-degree cell. */
export const firesNear = (cells: Cell[], lat: number, lon: number) =>
  cells.reduce((n, c) => (Math.abs(c[1] - lat) < 1.5 && distanceKm(lat, lon, c[1], c[0]) <= RADIUS_KM ? n + c[2] : n), 0);
