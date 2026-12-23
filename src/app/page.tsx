import Dashboard from "@/components/Dashboard";
import { RATINGS } from "@/lib/rating";

const CODE = "https://github.com/sjsreehari/PyroScan-AI";
const API = [
  ["/api/v1/predictions", "Rating, forecast, 90-day history and nearby fires for the eight regions"],
  ["/api/v1/risk?lat=8.52&lon=76.94", "The same for any point"],
  ["/api/v1/fires", "All detections in the last 24 hours, grouped by cell"],
];

export default function Page() {
  return (
    <>
      <a className="skip" href="#place">Skip to the rating</a>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="/">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 23a11 11 0 0 1 22 0" /><path className="hot" d="M10.500 23a5.500 5.500 0 0 1 11 0" /><circle cx="16" cy="23" r="2.200" /></svg>
            PyroScan
          </a>
          <nav aria-label="Page"><a href="#map">Map</a><a href="#regions">Regions</a><a href="#pipeline">Pipeline</a><a href="#api">API</a><a className="wide" href="#method">Method</a></nav>
        </div>
      </header>
      <main>
        <Dashboard />
        <section id="api" className="block wrap">
          <h2>Open API</h2>
          <p className="lead">JSON, no key needed, usable from any site.</p>
          <ul className="panel endpoints">{API.map(([path, what]) => <li key={path}><a href={path}><code>GET {path}</code></a><span>{what}</span></li>)}</ul>
        </section>
        <section id="method" className="block wrap method">
          <div>
            <h2>Method and limits</h2>
            <p>Ratings use the Canadian Forest Fire Weather Index, which fire agencies around the world use to judge how easily a fire would start and how hard it would be to stop. The code is tested against the worked example published with it.</p>
            <ul>
              <li>Each rating is for one point. Conditions differ across a region.</li>
              <li>The index knows the weather, not the vegetation. A city or desert can score as high as a forest.</li>
              <li>Satellites see heat, so gas flares and factories can appear as fires, and cloud can hide real ones.</li>
              <li>Detections are shown beside the rating and don’t change it.</li>
              <li>This is not an official warning. In danger, follow your local fire service.</li>
            </ul>
          </div>
          <table className="panel">
            <caption>Index value for each band</caption>
            <tbody>{RATINGS.map((r, i) => <tr key={r.id}><th scope="row"><i className={r.id} />{r.label}</th><td>{RATINGS[i + 1] ? `${r.from} to ${RATINGS[i + 1].from}` : `${r.from} and above`}</td></tr>)}</tbody>
          </table>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <p>Fire detections from <a href="https://firms.modaps.eosdis.nasa.gov/">NASA FIRMS</a>. Weather from <a href="https://open-meteo.com/">Open-Meteo</a>, CC BY 4.0. Borders from Natural Earth.</p>
          <p>Built by <a href="https://github.com/sjsreehari">Sreehari S J</a> and <a href="https://github.com/DeveloperAromal">Aromal S</a>. <a href={CODE}>Source code</a></p>
        </div>
      </footer>
    </>
  );
}
