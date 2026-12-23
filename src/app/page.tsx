import Dashboard from "@/components/Dashboard";
import { RATINGS } from "@/lib/rating";

const CODE = "https://github.com/sjsreehari/PyroScan-AI";

export default function Page() {
  return (
    <>
      <a className="skip" href="#place">Skip to the rating</a>
      <header className="top">
        <p className="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z" /></svg>
          PyroScan
        </p>
        <nav aria-label="Page">
          <a href="#regions">Regions</a>
          <a href="#method">Method</a>
          <a href={CODE}>Code</a>
        </nav>
      </header>
      <main>
        <Dashboard />
        <section id="method" className="method">
          <h2>How the rating is worked out</h2>
          <div className="prose">
            <p>PyroScan uses the Canadian Forest Fire Weather Index, the system fire agencies around the world use to judge how easily a fire would start and how hard it would be to stop. It takes the noon temperature, humidity, wind and rain for each of the last 90 days and tracks how dry the forest floor has become.</p>
            <p>The number is then placed in a band using the thresholds published by the European Forest Fire Information System.</p>
            <p>Satellite detections are shown next to the rating but don’t change it. A fire can burn on a low-danger day, and an extreme day can pass without one.</p>
          </div>
          <table className="bands">
            <caption>Index value for each band</caption>
            <tbody>
              {RATINGS.map((r, i) => (
                <tr key={r.id}>
                  <th scope="row"><i className={`dot ${r.id}`} />{r.label}</th>
                  <td>{RATINGS[i + 1] ? `${r.from} to ${RATINGS[i + 1].from}` : `${r.from} and above`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="prose limits">
            <h3>What it can’t tell you</h3>
            <ul>
              <li>Each rating is for one point. Conditions differ across a region.</li>
              <li>It knows the weather, not the land. A city or desert can score as high as a forest.</li>
              <li>Satellites see heat, so gas flares and factories can appear as fires, and cloud can hide real ones.</li>
              <li>This is not an official warning. In danger, follow your local fire service.</li>
            </ul>
          </div>
        </section>
      </main>
      <footer>
        <p>Fire detections from <a href="https://firms.modaps.eosdis.nasa.gov/">NASA FIRMS</a>. Weather from <a href="https://open-meteo.com/">Open-Meteo</a>, CC BY 4.0. Land shapes from Natural Earth.</p>
        <p>Built by <a href="https://github.com/sjsreehari">Sreehari S J</a> and <a href="https://github.com/DeveloperAromal">Aromal S</a>.</p>
      </footer>
    </>
  );
}
