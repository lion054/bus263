import { forwardRef } from "react";
import AsyncSelect from "react-select/async";

// Airport type-ahead over ~3,200 airports with scheduled flights (OurAirports open data,
// public domain), loaded once on first use from /data/airports.json.
// Row format: [iata, name, city, country, iso, weight(2 = large, 1 = medium)]
const SADC = new Set(["ZW", "ZA", "ZM", "BW", "MW", "MZ", "NA", "TZ", "AO", "LS", "SZ", "MU", "MG", "CD", "SC", "KM"]);
const CITY_FIX = { LLW: "Lilongwe", MQP: "Nelspruit / Mbombela" };
const POPULAR = ["HRE", "VFA", "BUQ", "JNB", "CPT", "DUR", "LUN", "LVI", "GBE", "WDH", "LLW", "BLZ", "MPM", "DAR", "NBO", "ADD", "DXB", "LHR"];

const HUBS = new Set(POPULAR);
let cache = null;
const load = () =>
  (cache ||= fetch("/data/airports.json")
    .then((r) => r.json())
    .then((rows) =>
      rows.map(([iata, name, city, country, iso, w]) => {
        const c = CITY_FIX[iata] || city || name;
        return { iata, name, city: c, country, iso, w, value: iata, label: `${c} (${iata})`, hay: fold(`${iata} ${c} ${name} ${country}`) };
      })
    )
    .catch(() => {
      cache = null;
      return [];
    }));

const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const score = (a, q) => {
  const city = fold(a.city);
  const name = fold(a.name);
  let s = 0;
  if (city.startsWith(q)) s = 60;
  else if (name.startsWith(q)) s = 45;
  else if (city.includes(q)) s = 30;
  else if (name.includes(q)) s = 22;
  else if (q.length >= 3 && fold(a.country).startsWith(q)) s = 12;
  // a 3-letter code match counts, but never stacks with a name match ("lil" → Lilongwe before Lille)
  if (q.length === 3 && a.iata.toLowerCase() === q) s = Math.max(s, 55);
  if (!s) return 0;
  return s + a.w * 6 + (SADC.has(a.iso) ? 8 : 0) + (a.iso === "ZW" ? 6 : 0) + (HUBS.has(a.iata) ? 5 : 0);
};

export const searchAirports = async (input) => {
  const list = await load();
  const q = fold(input.trim());
  if (!q) return POPULAR.map((c) => list.find((a) => a.iata === c)).filter(Boolean);
  return list
    .map((a) => [score(a, q), a])
    .filter(([s]) => s > 0)
    .sort((x, y) => y[0] - x[0])
    .slice(0, 8)
    .map(([, a]) => a);
};

const AirportSelect = forwardRef(({ value, onChange, placeholder = "City or airport", ...rest }, ref) => (
  <AsyncSelect
    ref={ref}
    classNamePrefix="rs"
    cacheOptions
    defaultOptions
    loadOptions={searchAirports}
    value={value || null}
    onChange={(opt) => opt && onChange(opt)}
    getOptionValue={(o) => o.iata}
    formatOptionLabel={(a, { context }) =>
      context === "value" ? (
        `${a.city} (${a.iata})`
      ) : (
        <div className="ps-opt ps-opt--air">
          <span className="ps-opt__main">
            {a.city} <b className="ps-iata">{a.iata}</b>
          </span>
          <span className="ps-opt__sub">
            {a.name} · {a.country}
          </span>
        </div>
      )
    }
    placeholder={placeholder}
    noOptionsMessage={() => "No airport found. Try a city or 3-letter code"}
    loadingMessage={() => "Finding airports…"}
    components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
    {...rest}
  />
));

export default AirportSelect;
