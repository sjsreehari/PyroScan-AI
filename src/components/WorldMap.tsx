"use client";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land from "world-atlas/land-110m.json";
import type { Cell } from "@/lib/fires";
import type { RatingId } from "@/lib/rating";
import type { Place } from "@/lib/regions";

const topo = land as unknown as Topology<{ land: GeometryCollection }>;
const all = feature(topo, topo.objects.land);
// Antarctica is left off: nothing burns there and it takes a third of the height.
const shape = {
  type: "MultiPolygon" as const,
  coordinates: all.features.flatMap(({ geometry: g }) => (g.type === "MultiPolygon" ? g.coordinates : g.type === "Polygon" ? [g.coordinates] : []))
    .filter((poly) => poly[0].some(([, lat]) => lat > -58)),
};
const FRAME = { type: "MultiPoint" as const, coordinates: [[-168, 0], [180, 0], [0, 78], [0, -56], [-120, 78], [140, 78]] };

type Props = {
  cells: Cell[] | null;
  markers: (Place & { rating: RatingId | null })[];
  chosen: Place;
  onPick: (p: Place) => void;
  onPoint: (lat: number, lon: number) => void;
};

export default function WorldMap({ cells, markers, chosen, onPick, onPoint }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const projection = useMemo(() => (size.w ? geoNaturalEarth1().fitExtent([[6, 6], [size.w - 6, size.h - 6]], FRAME) : null), [size]);

  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext("2d");
    if (!el || !ctx || !projection) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    el.width = size.w * dpr; el.height = size.h * dpr;
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(el);
    ctx.fillStyle = css.getPropertyValue("--land");
    ctx.beginPath(); geoPath(projection, ctx)(shape); ctx.fill();
    ctx.fillStyle = css.getPropertyValue("--fire");
    const k = Math.max(0.55, Math.min(1.2, size.w / 1000));
    for (const [lon, lat, n] of cells ?? []) {
      const p = projection([lon, lat]);
      if (!p) continue;
      ctx.globalAlpha = Math.min(0.9, 0.42 + n / 40);
      ctx.beginPath(); ctx.arc(p[0], p[1], k * Math.min(4.5, 0.9 + Math.sqrt(n) * 0.35), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [cells, projection, size]);

  const pos = (p: Place) => {
    const xy = projection?.([p.lon, p.lat]);
    return xy ? { left: xy[0], top: xy[1] } : { display: "none" };
  };

  return (
    <div className="map" ref={box}>
      <canvas ref={canvas} role="img" aria-label="World map of fires seen by satellite in the last 24 hours" onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const ll = projection?.invert?.([e.clientX - r.left, e.clientY - r.top]);
        if (ll && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 85) onPoint(ll[1], ll[0]);
      }} />
      {markers.map((m) => (
        <button key={m.id} className={`marker ${m.rating ?? ""}`} style={pos(m)} aria-pressed={m.id === chosen.id} onClick={() => onPick(m)}>
          <i /><span>{m.name}</span>
        </button>
      ))}
      <div className="sight" style={pos(chosen)} aria-hidden="true" />
    </div>
  );
}
