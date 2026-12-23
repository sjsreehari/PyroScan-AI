import type { Assessment } from "@/lib/weather";

/** Today's calculation, from the weather to the index. */
export default function Chain({ data: { today: t, codes: c } }: { data: Assessment }) {
  const steps: [string, [string, string | number][]][] = [
    ["Noon weather", [["Temperature", `${t.temp} °C`], ["Humidity", `${t.rh}%`], ["Wind", `${t.wind} km/h`], ["Rain, 24 h", `${t.rain} mm`]]],
    ["Fuel moisture", [["Surface litter (FFMC)", c.ffmc], ["Topsoil (DMC)", c.dmc], ["Deep soil (DC)", c.dc]]],
    ["Fire behaviour", [["Rate of spread (ISI)", c.isi], ["Fuel available (BUI)", c.bui]]],
    ["Result", [["Fire weather index", t.fwi]]],
  ];
  return <ol className="chain">{steps.map(([name, rows]) => <li key={name}><h4>{name}</h4><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></li>)}</ol>;
}
