"use client";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land from "world-atlas/countries-110m.json";
import type { Cell } from "@/lib/fires";
import type { RatingId } from "@/lib/rating";
import type { Place } from "@/lib/regions";

const topo = land as unknown as Topology<{ countries: GeometryCollection }>;
const all = feature(topo, topo.objects.countries);
// Antarctica is left off: nothing burns there and it takes a third of the height.
const shape = { ...all, features: all.features.filter((f) => f.id !== "010") };
const FRAME = { type: "MultiPoint" as const, coordinates: [[-168, 0], [180, 0], [0, 78], [0, -56], [-120, 78], [140, 78]] };
const HEAT = ["#c8361d", "#f0641e", "#ff9a3d", "#ffd27a"];
const MAX = 12;

type View = { k: number; x: number; y: number };
type Props = {
  cells: Cell[] | null;
  markers: (Place & { rating: RatingId | null })[];
  chosen: Place;
  onPick: (p: Place) => void;
  onPoint: (lat: number, lon: number) => void;
};

export default function WorldMap({ cells, markers, chosen, onPick, onPoint }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; from: View; moved: boolean } | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const base = useMemo(() => (size.w ? geoNaturalEarth1().fitExtent([[8, 8], [size.w - 8, size.h - 8]], FRAME) : null), [size]);
  const projection = useMemo(() => {
    if (!base) return null;
    const [tx, ty] = base.translate();
    return geoNaturalEarth1().scale(base.scale() * view.k).translate([tx * view.k + view.x, ty * view.k + view.y]);
  }, [base, view]);

  const clamp = ({ k, x, y }: View): View => ({ k, x: Math.min(0, Math.max(size.w * (1 - k), x)), y: Math.min(0, Math.max(size.h * (1 - k), y)) });
  const zoom = (by: number) => setView((v) => {
    const k = Math.min(MAX, Math.max(1, v.k * by));
    const p = base?.([chosen.lon, chosen.lat]) ?? [size.w / 2, size.h / 2];
    return clamp({ k, x: size.w / 2 - p[0] * k, y: size.h / 2 - p[1] * k });
  });

  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext("2d");
    if (!el || !ctx || !projection) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), path = geoPath(projection, ctx);
    el.width = size.w * dpr; el.height = size.h * dpr;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 0.5; ctx.strokeStyle = "#1c2a3b"; ctx.beginPath(); path(geoGraticule10()); ctx.stroke();
    ctx.fillStyle = "#26364a"; ctx.strokeStyle = "#3a4d65"; ctx.lineWidth = 0.6; ctx.beginPath(); path(shape); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    const z = Math.max(0.6, Math.min(1.15, size.w / 950)) * Math.sqrt(view.k);
    for (const [lon, lat, n, frp] of cells ?? []) {
      const p = projection([lon, lat]);
      if (!p || p[0] < -9 || p[1] < -9 || p[0] > size.w + 9 || p[1] > size.h + 9) continue;
      const heat = frp < 15 ? 0 : frp < 50 ? 1 : frp < 200 ? 2 : 3;
      ctx.fillStyle = HEAT[heat];
      ctx.globalAlpha = Math.min(0.6, 0.26 + n / 110);
      ctx.beginPath(); ctx.arc(p[0], p[1], z * Math.min(3.6, 0.75 + Math.sqrt(n) * 0.22 + heat * 0.2), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }, [cells, projection, size, view.k]);

  const pos = (p: Place) => {
    const xy = projection?.([p.lon, p.lat]);
    return xy && xy[0] >= 0 && xy[1] >= 0 && xy[0] <= size.w && xy[1] <= size.h ? { left: xy[0], top: xy[1] } : { display: "none" };
  };

  return (
    <div className={`map ${view.k > 1 ? "zoomed" : ""}`} ref={box}>
      <canvas ref={canvas} role="img" aria-label="World map of fires seen by satellite in the last 24 hours"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, from: view, moved: false }; if (view.k > 1) e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 6) d.moved = true;
          if (view.k > 1 && d.moved) setView(clamp({ k: d.from.k, x: d.from.x + dx, y: d.from.y + dy }));
        }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.moved) return;
          const r = e.currentTarget.getBoundingClientRect();
          const ll = projection?.invert?.([e.clientX - r.left, e.clientY - r.top]);
          if (ll && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 85) onPoint(ll[1], ll[0]);
        }} />
      {markers.map((m) => (
        <button key={m.id} className={`marker ${m.rating ?? ""}`} style={pos(m)} aria-pressed={m.id === chosen.id} onClick={() => onPick(m)}><i /><span>{m.name}</span></button>
      ))}
      <div className="sight" style={pos(chosen)} aria-hidden="true" />
      <div className="zoom"><button onClick={() => zoom(2)} disabled={view.k >= MAX} aria-label="Zoom in"><Plus aria-hidden="true" /></button><button onClick={() => zoom(0.5)} disabled={view.k <= 1} aria-label="Zoom out"><Minus aria-hidden="true" /></button></div>
      <div className="legend" aria-hidden="true"><span>Fire power</span><i style={{ background: `linear-gradient(90deg, ${HEAT.join(",")})` }} /><span>200+ MW</span></div>
    </div>
  );
}
