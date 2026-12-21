import { forwardRef, useMemo, useRef } from "react";
import AsyncSelect from "react-select/async";
import { countryOf, nearestCity, searchPlaces } from "../../../lib/places";
import Icon from "../Icon";

// Bold the part of a name the traveller has typed ("Bula" → <mark>Bula</mark>wayo).
const hl = (text = "", q = "") => {
  const i = q ? text.toLowerCase().indexOf(q.trim().toLowerCase()) : -1;
  if (i < 0 || !q.trim()) return text;
  const n = q.trim().length;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + n)}</mark>
      {text.slice(i + n)}
    </>
  );
};

// From/To picker: our served cities first, then OpenStreetMap place predictions that
// resolve to the nearest served city (the option value is always a backend location id).
const PlaceSelect = forwardRef(({ options = [], exclude, value, onChange, placeholder, className, ...rest }, ref) => {
  const timer = useRef();
  const cities = useMemo(() => options.filter((o) => String(o.id) !== String(exclude ?? "")), [options, exclude]);
  // served cities first; cities with no bus of their own yet get their own group (they open the trip plan map)
  const grouped = (list) => {
    const served = list.filter((o) => !o.beyond);
    const far = list.filter((o) => o.beyond);
    if (!far.length) return served;
    return [...(served.length ? [{ label: "Cities we serve", options: served }] : []), { label: "Further afield · partly by bus", options: far }];
  };

  const loadOptions = (input) =>
    new Promise((resolve) => {
      clearTimeout(timer.current);
      const q = input.trim().toLowerCase();
      const local = cities.filter((o) => o.label.toLowerCase().includes(q));
      if (q.length < 3) {
        resolve(grouped(local));
        return;
      }
      timer.current = setTimeout(async () => {
        const places = await searchPlaces(input);
        const servedCities = cities.filter((o) => !o.beyond);
        const localIds = new Set(local.map((o) => String(o.id)));
        const predicted = [];
        places.forEach((p) => {
          const near = nearestCity(p.point, servedCities);
          if (!near || near.km > 400) return; // too far from any route we serve
          // skip a prediction that is just one of our own cities
          if (near.km < 8 && localIds.has(String(near.option.id))) return;
          predicted.push({
            ...near.option,
            value: `${near.option.value}::${p.key}`,
            place: p.name,
            context: p.context,
            km: Math.round(near.km),
          });
        });
        const g = grouped(local);
        const groups = !local.length ? [] : g[0]?.options ? [...g] : [{ label: "Cities we serve", options: g }];
        if (predicted.length) groups.push({ label: "Nearby places · © OpenStreetMap", options: predicted.slice(0, 5) });
        resolve(groups);
      }, 280);
    });

  const formatOptionLabel = (opt, { context, inputValue }) => {
    if (context === "value") return opt.label;
    if (opt.place) {
      return (
        <div className="ps-row">
          <span className="ps-ico">
            <Icon name="pin" />
          </span>
          <div className="ps-opt">
            <span className="ps-opt__main">{hl(opt.place, inputValue)}</span>
            <span className="ps-opt__sub">
              {opt.context ? `${opt.context} · ` : ""}
              {opt.km < 8 ? "board in " : `nearest stop ${opt.km} km · `}
              <b>{opt.label}</b>
            </span>
          </div>
        </div>
      );
    }
    return (
      <div className="ps-row">
        <span className={`ps-ico${opt.beyond ? " ps-ico--far" : ""}`}>
          <Icon name={opt.beyond ? "pin" : "bus"} />
        </span>
        <div className="ps-opt">
          <span className="ps-opt__main">{hl(opt.label.split(",")[0], inputValue)}</span>
          <span className="ps-opt__sub">
            {countryOf(opt.label)}
            {opt.beyond && <em className="ps-far"> · partly by bus, we map the rest</em>}
          </span>
        </div>
        <span className="ps-key" aria-hidden="true">
          ↵
        </span>
      </div>
    );
  };

  return (
    <AsyncSelect
      ref={ref}
      className={className}
      classNamePrefix="rs"
      cacheOptions={false}
      defaultOptions={grouped(cities)}
      loadOptions={loadOptions}
      value={value || null}
      onChange={(opt) => opt && onChange({ ...opt, value: opt.label })}
      formatOptionLabel={formatOptionLabel}
      placeholder={placeholder}
      noOptionsMessage={({ inputValue }) => (inputValue.length < 3 ? "Type a city, town or landmark" : "No matching place near our routes")}
      loadingMessage={() => "Searching places…"}
      components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
      {...rest}
    />
  );
});

export default PlaceSelect;
