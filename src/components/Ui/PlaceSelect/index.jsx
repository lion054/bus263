import { forwardRef, useMemo, useRef } from "react";
import AsyncSelect from "react-select/async";
import { countryOf, nearestCity, searchPlaces } from "../../../lib/places";

// From/To picker: our served cities first, then OpenStreetMap place predictions that
// resolve to the nearest served city (the option value is always a backend location id).
const PlaceSelect = forwardRef(({ options = [], exclude, value, onChange, placeholder, className, ...rest }, ref) => {
  const timer = useRef();
  const cities = useMemo(() => options.filter((o) => String(o.id) !== String(exclude ?? "")), [options, exclude]);

  const loadOptions = (input) =>
    new Promise((resolve) => {
      clearTimeout(timer.current);
      const q = input.trim().toLowerCase();
      const local = cities.filter((o) => o.label.toLowerCase().includes(q));
      if (q.length < 3) {
        resolve(local);
        return;
      }
      timer.current = setTimeout(async () => {
        const places = await searchPlaces(input);
        const localIds = new Set(local.map((o) => String(o.id)));
        const predicted = [];
        places.forEach((p) => {
          const near = nearestCity(p.point, cities);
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
        const groups = [];
        if (local.length) groups.push({ label: "Cities we serve", options: local });
        if (predicted.length) groups.push({ label: "Nearby places · © OpenStreetMap", options: predicted.slice(0, 5) });
        resolve(groups);
      }, 280);
    });

  const formatOptionLabel = (opt, { context }) => {
    if (context === "value") return opt.label;
    if (opt.place) {
      return (
        <div className="ps-opt">
          <span className="ps-opt__main">{opt.place}</span>
          <span className="ps-opt__sub">
            {opt.context ? `${opt.context} · ` : ""}
            {opt.km < 8 ? "board in " : `nearest stop ${opt.km} km · `}
            <b>{opt.label}</b>
          </span>
        </div>
      );
    }
    return (
      <div className="ps-opt">
        <span className="ps-opt__main">{opt.label.split(",")[0]}</span>
        <span className="ps-opt__sub">{countryOf(opt.label)}</span>
      </div>
    );
  };

  return (
    <AsyncSelect
      ref={ref}
      className={className}
      classNamePrefix="rs"
      cacheOptions={false}
      defaultOptions={cities}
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
