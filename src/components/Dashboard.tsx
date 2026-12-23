"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { firesNear, type Fires } from "@/lib/fires";
import { ratingById } from "@/lib/rating";
import { REGIONS, type Place } from "@/lib/regions";
import { assessPoints, type Assessment, type Day } from "@/lib/weather";
import DangerSign from "./DangerSign";
import PlaceSearch from "./PlaceSearch";
import WorldMap from "./WorldMap";

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

// The server shares one free weather quota between all visitors. If it runs out,
// the same calculation runs here with the visitor's own quota.
const loadRegions = () => get<{ regions: Assessment[] }>("/api/v1/predictions").then((r) => r.regions).catch(() => assessPoints(REGIONS));
const loadPlace = (p: Place) => get<Assessment>(`/api/v1/risk?lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}`).catch(() => assessPoints([p]).then((a) => a[0]));

const weekday = (d: string, i: number) => (i ? new Date(`${d}T12:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }) : "Today");
const coords = (p: Place) => `${Math.abs(p.lat).toFixed(2)}° ${p.lat < 0 ? "S" : "N"}, ${Math.abs(p.lon).toFixed(2)}° ${p.lon < 0 ? "W" : "E"}`;

function ago(iso: string) {
  const min = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return min < 90 ? `${min} minutes ago` : `${Math.round(min / 60)} hours ago`;
}

function Outlook({ days }: { days: Day[] }) {
  return (
    <ol className="outlook">
      {days.map((d, i) => (
        <li key={d.date} className={d.rating}>
          <span>{weekday(d.date, i)}</span>
          <b>{ratingById(d.rating).label}</b>
          <small>{d.snow ? "Snow" : d.fwi}</small>
        </li>
      ))}
    </ol>
  );
}

export default function Dashboard() {
  const [fires, setFires] = useState<Fires | null>(null), [firesDown, setFiresDown] = useState(false);
  const [regions, setRegions] = useState<Assessment[] | null>(null), [regionsDown, setRegionsDown] = useState(false);
  const [chosen, setChosen] = useState<Place>(REGIONS[0]);
  const [other, setOther] = useState<{ id: string; data: Assessment | null; down?: boolean } | null>(null);
  const touched = useRef(false), panel = useRef<HTMLElement>(null);

  const load = useCallback(() => {
    setRegionsDown(false); setFiresDown(false);
    loadRegions().then(setRegions, () => setRegionsDown(true));
    get<Fires>("/api/v1/fires").then(setFires, () => setFiresDown(true));
  }, []);

  const choose = useCallback((p: Place, scroll = true) => {
    touched.current = true;
    setChosen(p);
    const region = REGIONS.some((r) => r.id === p.id);
    history.replaceState(null, "", region ? `?region=${p.id}` : `?at=${p.lat.toFixed(2)},${p.lon.toFixed(2)}${p.id === "here" ? "" : `&name=${encodeURIComponent(p.name)}`}`);
    if (!region) {
      setOther({ id: p.id, data: null });
      const done = (data: Assessment | null) => setOther((o) => (o?.id === p.id ? { id: p.id, data, down: !data } : o));
      loadPlace(p).then(done, () => done(null));
    }
    if (scroll && matchMedia("(max-width: 899px)").matches) panel.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, []);

  useEffect(() => {
    load();
    const q = new URLSearchParams(location.search);
    const region = REGIONS.find((r) => r.id === q.get("region"));
    const [lat, lon] = (q.get("at") ?? "").split(",").map(Number);
    if (region) choose(region, false);
    else if (q.get("at") && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) choose({ id: `p${lat},${lon}`, name: q.get("name")?.slice(0, 60) || "Chosen point", area: "", lat, lon }, false);
  }, [load, choose]);

  const ranked = useMemo(() => REGIONS.map((r, i) => ({ ...r, data: regions?.[i] ?? null })).sort((a, b) => (b.data?.today.fwi ?? 0) - (a.data?.today.fwi ?? 0)), [regions]);
  // Open on the region with the highest danger unless the visitor has already picked a place.
  useEffect(() => { if (regions && !touched.current) setChosen(ranked[0]); }, [regions, ranked]);

  const isRegion = REGIONS.some((r) => r.id === chosen.id);
  const data = isRegion ? ranked.find((r) => r.id === chosen.id)!.data : other?.id === chosen.id ? other.data : null;
  const down = isRegion ? regionsDown : other?.down;
  const near = (p: Place) => (fires ? firesNear(fires.cells, p.lat, p.lon) : null);
  const nearby = near(chosen);

  return (
    <>
      <div className="stage">
        <section className="world" aria-label="Fire map">
          <div className="lede">
            <h1>Where the world is burning, and where it could</h1>
            <p aria-live="polite">
              {fires ? <>Satellites picked up <strong>{fires.count.toLocaleString("en")}</strong> fire detections in the last 24 hours. The newest was {ago(fires.updated)}.</>
                : firesDown ? "NASA’s fire feed isn’t answering, so the map has no fires on it right now. Ratings still work."
                : "Loading the last 24 hours of satellite fire detections…"}
            </p>
          </div>
          <WorldMap cells={fires?.cells ?? null} chosen={chosen} onPick={choose}
            markers={ranked.map((r) => ({ ...r, rating: r.data?.today.rating ?? null }))}
            onPoint={(lat, lon) => choose({ id: `p${lat.toFixed(2)},${lon.toFixed(2)}`, name: "Chosen point", area: "", lat, lon })} />
        </section>

        <section id="place" className="board" ref={panel} aria-label="Fire danger for the chosen place">
          <PlaceSearch onPick={choose} />
          <DangerSign fwi={data?.today.fwi ?? null} rating={data?.today.rating ?? null} />
          <div className="verdict" aria-live="polite">
            <h2>{chosen.name}</h2>
            <p className="where">{chosen.area || coords(chosen)}</p>
            {data ? (
              <>
                <p className="say">Fire danger today is <strong>{ratingById(data.today.rating).label.toLowerCase()}</strong>, with an index of {data.today.fwi}.</p>
                <p>{data.reason}</p>
                <p>{nearby === null ? "" : nearby === 0 ? "No fires detected within 100 km in the last 24 hours." : `${nearby.toLocaleString("en")} fire detection${nearby === 1 ? "" : "s"} within 100 km in the last 24 hours.`}</p>
              </>
            ) : down ? <p>The weather service isn’t answering. <button className="link" onClick={() => (isRegion ? load() : choose(chosen))}>Try again</button></p>
              : <p>Working out the rating from 90 days of weather…</p>}
          </div>
          {data && <Outlook days={data.days} />}
          {data && (
            <details>
              <summary>The numbers behind it</summary>
              <dl>
                <div><dt>Noon temperature</dt><dd>{data.today.temp} °C</dd></div>
                <div><dt>Humidity</dt><dd>{data.today.rh}%</dd></div>
                <div><dt>Wind</dt><dd>{data.today.wind} km/h</dd></div>
                <div><dt>Rain in 24 hours</dt><dd>{data.today.rain} mm</dd></div>
                <div><dt>Litter dryness (FFMC)</dt><dd>{data.codes.ffmc}</dd></div>
                <div><dt>Topsoil dryness (DMC)</dt><dd>{data.codes.dmc}</dd></div>
                <div><dt>Deep drought (DC)</dt><dd>{data.codes.dc}</dd></div>
                <div><dt>Likely spread (ISI)</dt><dd>{data.codes.isi}</dd></div>
                <div><dt>Fuel to burn (BUI)</dt><dd>{data.codes.bui}</dd></div>
              </dl>
            </details>
          )}
        </section>
      </div>

      <section id="regions" className="regions">
        <h2>Eight regions, most dangerous first</h2>
        <ul>
          {ranked.map((r) => {
            const n = near(r);
            return (
              <li key={r.id}>
                <button onClick={() => { choose(r, false); panel.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }); }} aria-pressed={r.id === chosen.id}>
                  <span className="name"><b>{r.name}</b> {r.area}</span>
                  <span className={`tag ${r.data?.today.rating ?? ""}`}>{r.data ? ratingById(r.data.today.rating).label : regionsDown ? "No data" : "Loading"}</span>
                  <span className="bars" aria-hidden="true">{r.data?.days.map((d) => <i key={d.date} className={d.rating} style={{ height: `${Math.max(8, Math.min(100, d.fwi * 1.6))}%` }} />)}</span>
                  <span className="near">{n === null ? "" : `${n.toLocaleString("en")} detection${n === 1 ? "" : "s"} nearby`}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="key">Bars show the index for today and the next five days.</p>
      </section>
    </>
  );
}
