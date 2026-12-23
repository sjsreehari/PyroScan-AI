"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { firesNear, type Fires } from "@/lib/fires";
import { ratingById } from "@/lib/rating";
import { REGIONS, type Place } from "@/lib/regions";
import { assessPoints, type Assessment, type Day } from "@/lib/weather";
import Chain from "./Chain";
import Pipeline, { type Weather } from "./Pipeline";
import PlaceSearch from "./PlaceSearch";
import Scale from "./Scale";
import Trend from "./Trend";
import WorldMap from "./WorldMap";

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

// The server shares one free weather quota between all visitors. If it runs out,
// the same calculation runs here with the visitor's own quota.
const loadRegions = () => get<{ regions: Assessment[]; weather: Weather | null }>("/api/v1/predictions").catch(async () => ({ regions: await assessPoints(REGIONS), weather: null }));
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
  const [weather, setWeather] = useState<Weather | null>(null);
  const [chosen, setChosen] = useState<Place>(REGIONS[0]);
  const [other, setOther] = useState<{ id: string; data: Assessment | null; down?: boolean } | null>(null);
  const touched = useRef(false), panel = useRef<HTMLElement>(null);

  const load = useCallback(() => {
    setRegionsDown(false); setFiresDown(false);
    loadRegions().then((r) => { setRegions(r.regions); setWeather(r.weather); }, () => setRegionsDown(true));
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
    if (scroll && matchMedia("(max-width: 999px)").matches) panel.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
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

  const high = regions?.filter((r) => ["high", "very-high", "extreme"].includes(r.today.rating)).length;
  const strongest = fires?.cells.reduce((a, c) => Math.max(a, c[3]), 0);
  const silent = fires?.sources.filter((s) => !s.ok).map((s) => s.satellite) ?? [];
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

  return (
    <>
      <section className="head wrap">
        <div>
          <h1>Global wildfire monitor</h1>
          <p>Satellite fire detections and fire danger for any place on Earth.</p>
        </div>
        <p className="live" role="status"><i className={fires && regions ? (silent.length ? "part" : "up") : firesDown || regionsDown ? "down" : "wait"} />
          {firesDown && regionsDown ? "Data feeds are offline" : firesDown ? "Fire feed offline, ratings working" : regionsDown ? "Weather feed offline, fires working" : fires && regions ? (silent.length ? `No data from ${silent.join(" or ")} today, other feeds working` : "All feeds working") : "Connecting to data feeds"}</p>
      </section>

      <dl className="stats wrap">
        <div><dt>Detections, 24 hours</dt><dd>{fires ? fires.count.toLocaleString("en") : "–"}</dd></div>
        <div><dt>Latest satellite pass</dt><dd>{fires ? ago(fires.updated) : "–"}</dd></div>
        <div><dt>Strongest detection</dt><dd>{strongest !== undefined ? `${strongest.toLocaleString("en")} MW` : "–"}</dd></div>
        <div><dt>Watched regions at high or above</dt><dd>{high !== undefined ? `${high} of ${REGIONS.length}` : "–"}</dd></div>
      </dl>

      <div className="stage wrap" id="map">
        <section className="panel world" aria-label="Fire map">
          <WorldMap cells={fires?.cells ?? null} chosen={chosen} onPick={choose}
            markers={ranked.map((r) => ({ ...r, rating: r.data?.today.rating ?? null }))}
            onPoint={(lat, lon) => choose({ id: `p${lat.toFixed(2)},${lon.toFixed(2)}`, name: "Chosen point", area: "", lat, lon })} />
          <p className="tip">{firesDown ? <>NASA’s fire feed isn’t answering. <button className="link" onClick={load}>Try again</button></> : "Select anywhere on the map to rate that point."}</p>
        </section>

        <section id="place" className="panel place" ref={panel} aria-label="Fire danger for the chosen place">
          <PlaceSearch onPick={choose} />
          <div aria-live="polite">
            <div className="who"><div><h2>{chosen.name}</h2><p>{chosen.area || coords(chosen)}</p></div>{data && <p className={`tag ${data.today.rating}`}>{ratingById(data.today.rating).label}</p>}</div>
            {data ? (
              <>
                <p className="index"><b>{data.today.fwi}</b> fire weather index today</p>
                <Scale fwi={data.today.fwi} rating={data.today.rating} />
                <p>{data.reason}</p>
                <p>{nearby === null ? "" : nearby === 0 ? "No fires detected within 100 km in the last 24 hours." : `${nearby.toLocaleString("en")} fire detection${nearby === 1 ? "" : "s"} within 100 km in the last 24 hours.`}</p>
              </>
            ) : down ? <p>The weather service isn’t answering. <button className="link" onClick={() => (isRegion ? load() : choose(chosen))}>Try again</button></p>
              : <p>Calculating from 90 days of weather…</p>}
          </div>
          {data && <Outlook days={data.days} />}
        </section>
      </div>

      {data && (
        <section className="detail wrap" aria-label={`Analysis for ${chosen.name}`}>
          <div className="panel"><Trend data={data} /></div>
          <div className="panel"><h3>How today’s index for {chosen.name} was calculated</h3><Chain data={data} /></div>
        </section>
      )}

      <section id="regions" className="block wrap">
        <h2>Watched regions</h2>
        <ul className="panel regions">
          {ranked.map((r) => {
            const n = near(r);
            return (
              <li key={r.id}>
                <button onClick={() => { choose(r, false); panel.current?.scrollIntoView({ behavior: smooth(), block: "nearest" }); }} aria-pressed={r.id === chosen.id}>
                  <span className="name"><b>{r.name}</b> {r.area}</span>
                  <span className={`tag ${r.data?.today.rating ?? ""}`}>{r.data ? ratingById(r.data.today.rating).label : regionsDown ? "No data" : "Loading"}</span>
                  <span className="fwi">{r.data ? (r.data.today.snow ? "Snow" : `Index ${r.data.today.fwi}`) : ""}</span>
                  <span className="bars" aria-hidden="true">{r.data?.days.map((d) => <i key={d.date} className={d.rating} style={{ height: `${Math.max(8, Math.min(100, d.fwi * 1.6))}%` }} />)}</span>
                  <span className="near">{n === null ? "" : `${n.toLocaleString("en")} detection${n === 1 ? "" : "s"} nearby`}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="key">Bars show today and the next five days.</p>
      </section>

      <section id="pipeline" className="block wrap">
        <h2>Data pipeline</h2>
        <p className="lead">Every figure on this page passes through these steps. The numbers are from the latest run. Select a step to see what it does.</p>
        <Pipeline fires={fires} firesDown={firesDown} regions={regions} regionsDown={regionsDown} weather={weather} />
      </section>
    </>
  );
}
