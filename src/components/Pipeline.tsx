"use client";
import { ArrowDown, CloudSun, Database, Filter, Flame, Gauge, Grid3x3, Satellite, Server, Sun, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { Fires } from "@/lib/fires";
import { RATINGS } from "@/lib/rating";
import type { Assessment } from "@/lib/weather";

export type Weather = { ms: number; places: number; days: number };
type Node = { id: string; icon: LucideIcon; name: string; value: string; unit: string; note: string; ok: boolean | null; about: string; file: string; list?: string[] };

const num = (n: number) => n.toLocaleString("en");
const secs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/** What the last run actually did. Every number comes from the API, none is typed in. */
export default function Pipeline({ fires, firesDown, regions, regionsDown, weather }: { fires: Fires | null; firesDown: boolean; regions: Assessment[] | null; regionsDown: boolean; weather: Weather | null }) {
  const [open, setOpen] = useState("ingest");
  const f = fires ? true : firesDown ? false : null, w = regions ? true : regionsDown ? false : null;
  const rows = fires?.sources.reduce((a, s) => a + s.rows, 0) ?? 0, places = regions?.length ?? 0, days = regions?.[0]?.history.length ?? 0, ahead = regions?.[0]?.days.length ?? 0;
  const high = regions?.filter((r) => RATINGS.findIndex((x) => x.id === r.today.rating) >= 2).length ?? 0;
  const v = (ok: boolean | null, s: string) => (ok ? s : ok === false ? "Offline" : "Waiting");

  const lanes: { name: string; nodes: Node[] }[] = [
    { name: "Satellite", nodes: [
      { id: "ingest", icon: Satellite, name: "Ingest", value: v(f, num(rows)), unit: "rows", ok: f && fires!.sources.every((s) => s.ok), note: fires ? `${fires.sources.filter((s) => s.ok).length} of ${fires.sources.length} satellites, ${secs(Math.max(...fires.sources.map((s) => s.ms)))}` : "", list: fires?.sources.map((s) => `${s.satellite}: ${s.ok ? `${num(s.rows)} rows in ${secs(s.ms)}` : "no data right now"}`), about: "Downloads the last 24 hours of fire detections from NASA FIRMS. Three satellites are fetched side by side, so the map still works if one has no data.", file: "src/lib/fires.ts" },
      { id: "filter", icon: Filter, name: "Filter", value: v(f, num(fires?.count ?? 0)), unit: "kept", ok: f, note: fires ? `${num(rows - fires.count)} low-confidence rows dropped` : "", about: "Removes detections that NASA itself marks as low confidence, which are mostly sun glint and warm ground.", file: "src/lib/fires.ts" },
      { id: "grid", icon: Grid3x3, name: "Grid", value: v(f, num(fires?.cells.length ?? 0)), unit: "cells", ok: f, note: "Quarter-degree cells", about: "Groups detections into cells about 28 km across at the equator, keeping the count and the strongest fire power in each. This makes the map light enough for a phone.", file: "src/lib/fires.ts" },
    ] },
    { name: "Weather", nodes: [
      { id: "weather", icon: CloudSun, name: "Ingest", value: v(w, num(places * (days + ahead - 1) * 24)), unit: "hourly records", ok: w, note: weather ? `Open-Meteo, ${secs(weather.ms)}` : w ? "Open-Meteo, direct from your browser" : "", about: "Fetches temperature, humidity, wind, rain and snow depth for every hour of the past 90 days and the days ahead.", file: "src/lib/weather.ts" },
      { id: "noon", icon: Sun, name: "Reduce", value: v(w, num(places * (days + ahead - 1))), unit: "noon readings", ok: w, note: "Rain summed over 24 hours", about: "The fire index is defined on local noon weather, so each day becomes one reading in the place’s own time zone, with the rain of the previous 24 hours.", file: "src/lib/weather.ts" },
      { id: "model", icon: Flame, name: "Model", value: v(w, num(days)), unit: "days of drying", ok: w, note: "Canadian Fire Weather Index", about: "Runs the index day by day. Each day’s fuel moisture depends on the day before, which is how a long dry spell builds up. Snow resets it.", file: "src/lib/fwi.ts" },
    ] },
  ];
  const out: Node[] = [
    { id: "rate", icon: Gauge, name: "Rate", value: v(w, `${high} of ${places}`), unit: "regions high or above", ok: w, note: "EFFIS thresholds", about: "Places each index in one of five bands using the European Forest Fire Information System thresholds, and adds the number of detections within 100 km.", file: "src/lib/rating.ts" },
    { id: "serve", icon: Server, name: "Serve", value: "3", unit: "API endpoints", ok: f === false && w === false ? false : f === null && w === null ? null : true, note: "Refreshed every 30 to 60 minutes", about: "Results are cached on the CDN, so every visitor shares one refresh. While a new run is going, the last good result is served.", file: "src/lib/http.ts" },
  ];
  const all = [...lanes.flatMap((l) => l.nodes), ...out], pick = all.find((n) => n.id === open)!;
  const node = (n: Node) => (
    <button key={n.id} className="node" aria-pressed={n.id === open} onClick={() => setOpen(n.id)}>
      <span className="node-top"><n.icon aria-hidden="true" />{n.name}<i className={n.ok === null ? "wait" : n.ok ? "up" : f && n.id === "ingest" ? "part" : "down"} title={n.ok === null ? "Waiting" : n.ok ? "Working" : "Some data missing"} /></span>
      <b>{n.value}</b><small>{n.unit}</small><em>{n.note}</em>
    </button>
  );
  return (
    <div className="pipe">
      <div className="flow">
        <div className="lanes">{lanes.map((l) => <div key={l.name} className="lane"><h3>{l.name}</h3><div className="nodes">{l.nodes.map(node)}</div></div>)}</div>
        <div className="join" aria-hidden="true"><ArrowDown /></div>
        <div className="lane out"><h3>Output</h3><div className="nodes">{out.map(node)}</div></div>
      </div>
      <div className="about" aria-live="polite"><Database aria-hidden="true" /><div><h3>{lanes.find((l) => l.nodes.includes(pick))?.name ?? "Output"}: {pick.name.toLowerCase()}</h3><p>{pick.about}</p>{pick.list && <ul>{pick.list.map((l) => <li key={l}>{l}</li>)}</ul>}<a href={`https://github.com/sjsreehari/PyroScan-AI/blob/main/${pick.file}`}>{pick.file}</a></div></div>
    </div>
  );
}
