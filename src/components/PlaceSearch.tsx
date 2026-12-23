"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Place } from "@/lib/regions";

type Hit = { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number };

export default function PlaceSearch({ onPick }: { onPick: (p: Place) => void }) {
  const [q, setQ] = useState(""), [hits, setHits] = useState<Hit[]>([]), [note, setNote] = useState(""), [active, setActive] = useState(-1);
  const list = useId(), input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const name = q.trim();
    setActive(-1);
    if (name.length < 2) { setHits([]); setNote(""); return; }
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&name=${encodeURIComponent(name)}`, { signal: stop.signal });
        if (!res.ok) throw new Error(String(res.status));
        const found: Hit[] = (await res.json()).results ?? [];
        setHits(found);
        setNote(found.length ? "" : "No place found with that name. Check the spelling, or tap the map.");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setHits([]);
        setNote("Place search isn't answering. Tap the map instead.");
      }
    }, 250);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q]);

  const pick = (h: Hit) => {
    onPick({ id: `g${h.id}`, name: h.name, area: [h.admin1, h.country].filter(Boolean).join(", "), lat: h.latitude, lon: h.longitude });
    setQ(""); setHits([]);
    input.current?.blur();
  };

  const locate = () => navigator.geolocation?.getCurrentPosition(
    ({ coords }) => { setNote(""); onPick({ id: "here", name: "Your location", area: "", lat: coords.latitude, lon: coords.longitude }); },
    () => setNote("Your location isn't available. Search for a place or tap the map."),
    { timeout: 10_000, maximumAge: 600_000 },
  );

  return (
    <div className="search">
      <div className="field">
        <input ref={input} type="search" value={q} placeholder="Search for a place" aria-label="Search for a place" role="combobox" aria-expanded={hits.length > 0} aria-controls={list}
          aria-activedescendant={active >= 0 ? `${list}-${active}` : undefined} autoComplete="off" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, Math.min(hits.length - 1, a + (e.key === "ArrowDown" ? 1 : -1)))); }
            if (e.key === "Enter" && hits.length) pick(hits[Math.max(0, active)]);
            if (e.key === "Escape") { setQ(""); setHits([]); }
          }} />
        <button type="button" onClick={locate}>Use my location</button>
      </div>
      <ul id={list} role="listbox" aria-label="Places" hidden={!hits.length}>
        {hits.map((h, i) => (
          <li key={h.id} id={`${list}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(h); }}>
            {h.name} <small>{[h.admin1, h.country].filter(Boolean).join(", ")}</small>
          </li>
        ))}
      </ul>
      <p role="status">{note}</p>
    </div>
  );
}
