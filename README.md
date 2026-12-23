# PyroScan AI

Global wildfire monitoring: satellite fire detections and a fire danger forecast for any place on Earth.

**Live: https://pyroscan-ai.vercel.app**

![PyroScan showing a world map of fire detections beside the danger rating for a place](docs/screenshot.jpg)

## What it does

- **Maps active fires.** Satellite detections from NASA for the past day, refreshed every half hour.
- **Rates the danger.** Search for a place, tap the map or use your location to see today's rating and the next five days.
- **Explains itself.** Each rating shows its 90-day trend and the full calculation, from noon weather to the final index.
- **Shows its pipeline.** Row counts, timings and status for every processing step in the latest run.
- **Watches eight regions**, sorted with the most dangerous first.
- **Has an open JSON API** and needs no keys to run.

## How the rating works

PyroScan runs the [Canadian Forest Fire Weather Index](https://cwfis.cfs.nrcan.gc.ca/background/summary/fwi) over the last 90 days of noon weather, then places the result in a band using the [EFFIS](https://forest-fire.emergency.copernicus.eu/) thresholds.

| Index | Rating |
| --- | --- |
| below 11.2 | Low |
| 11.2 to 21.3 | Moderate |
| 21.3 to 38 | High |
| 38 to 50 | Very high |
| 50 and above | Extreme |

The code is in [`src/lib/fwi.ts`](src/lib/fwi.ts). Tests check it against the worked example published with the system.

**Limits.** A rating is for one point and knows the weather, not the vegetation. Satellites see heat, so gas flares and factories can appear as fires, and cloud can hide real ones. This is not an official warning service.

## Architecture

```mermaid
flowchart LR
  subgraph Satellite
    S1["Ingest<br>NASA FIRMS, 3 satellites"] --> S2["Filter<br>drop low confidence"] --> S3["Grid<br>quarter-degree cells"]
  end
  subgraph Weather
    W1["Ingest<br>Open-Meteo, 90 days hourly"] --> W2["Reduce<br>local noon readings"] --> W3["Model<br>Fire Weather Index"]
  end
  S3 --> R["Rate<br>EFFIS bands, fires within 100 km"]
  W3 --> R --> A["Serve<br>JSON API on Vercel CDN"] --> U[Web app]
```

![The pipeline view, with row counts and timings from the latest run](docs/pipeline.jpg)

- API answers are cached on the CDN, so visitors share one refresh. The last good answer is served while a new one is fetched.
- Fire detections are grouped into quarter-degree cells on the server, which keeps the map quick on a phone.
- If the server's weather quota runs out, the browser runs the same calculation itself.
- There is no database, no secret and no tracking.

## API

| Endpoint | Returns | Cached for |
| --- | --- | --- |
| `GET /api/v1/predictions` | Rating, forecast and nearby fires for the eight regions | 1 hour |
| `GET /api/v1/risk?lat=8.52&lon=76.94` | The same for any point | 1 hour |
| `GET /api/v1/fires` | All detections, grouped as `[lon, lat, count, max MW]` | 30 minutes |
| `GET /api/health` | Status and the deployed version | never |

Errors have the form `{ "error": "..." }`, with status 400 for a bad request and 503 when a data source is down.

## Run it

Needs Node 22 or newer.

```bash
git clone https://github.com/sjsreehari/PyroScan-AI.git
cd PyroScan-AI
npm install
npm run dev
```

`npm test` runs the tests, `npm run typecheck` checks types and `npm run build` makes a production build. Pushes to `main` deploy to Vercel.

## Version 1

The first version was a hackathon project: a Python multi-agent system that asked a language model for each rating. Its code is still in the history, [at commit 3021461](https://github.com/sjsreehari/PyroScan-AI/tree/3021461). Version 2 replaces the model's judgement with a published index, so the same weather always gives the same rating.

## Credits

Built by [Sreehari S J](https://github.com/sjsreehari) and [Aromal S](https://github.com/DeveloperAromal).

Fire data: NASA FIRMS (VIIRS on Suomi NPP, NOAA-20 and NOAA-21). Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0, free for non-commercial use. Land shapes: Natural Earth.

Licensed under [Apache 2.0](LICENSE).
