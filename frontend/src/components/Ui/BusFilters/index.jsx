import React, { useMemo } from "react";
import { OperatorBrand } from "../../../lib/operators";

/* ---------- helpers ---------- */
export const minutesOf = (t) => {
  const m = String(t || "").trim().match(/^(\d{1,2}):(\d{2})\s*([AP]M)?$/i);
  if (!m) return 0;
  let h = Number(m[1]) % 12;
  if (m[3] && m[3].toUpperCase() === "PM") h += 12;
  if (!m[3]) h = Number(m[1]);
  return h * 60 + Number(m[2]);
};
export const fare = (b) => Number(b?.adult_fair || 0);
export const hours = (b) => Number(b?.journey_hour || 0);
export const stopsOf = (b) => Math.max(0, String(b?.stoppage || "").split(",").filter(Boolean).length - 2);
export const fmtDur = (h) => {
  const mins = Math.round(Number(h || 0) * 60);
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return mm ? `${hh}h ${String(mm).padStart(2, "0")}m` : `${hh}h`;
};

/** Arrival in minutes from the departure day's midnight (overnight buses go past 1440). */
export const arrivalMin = (b) => {
  const dep = minutesOf(b?.start_time);
  const end = minutesOf(b?.end_time);
  const est = dep + Math.round(hours(b) * 60);
  if (!b?.end_time) return est;
  const k = Math.max(0, Math.round((est - end) / 1440));
  return end + k * 1440;
};
export const dayShift = (b) => Math.floor(arrivalMin(b) / 1440);
export const hhmm = (mins) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export const DEP_WINDOWS = [
  { key: "early", label: "Early", hint: "00:00–06:00", from: 0, to: 360, icon: "🌙" },
  { key: "morning", label: "Morning", hint: "06:00–12:00", from: 360, to: 720, icon: "🌅" },
  { key: "afternoon", label: "Afternoon", hint: "12:00–18:00", from: 720, to: 1080, icon: "☀️" },
  { key: "evening", label: "Evening", hint: "18:00–24:00", from: 1080, to: 1440, icon: "🌆" },
];

export const SORTS = [
  { key: "best", label: "Best" },
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "earliest", label: "Earliest departure", short: "Leaves first" },
  { key: "latest", label: "Latest departure", short: "Leaves last" },
  { key: "arrival", label: "Earliest arrival", short: "Arrives first" },
];

export const EMPTY_FILTERS = { companies: [], windows: [], arrWindows: [], direct: false, maxPrice: null, maxHours: null };
export const activeCount = (f = EMPTY_FILTERS) =>
  (f.companies?.length || 0) + (f.windows?.length || 0) + (f.arrWindows?.length || 0) + (f.direct ? 1 : 0) + (f.maxPrice != null ? 1 : 0) + (f.maxHours != null ? 1 : 0);
const inWindow = (keys, mins) => keys.some((k) => { const w = DEP_WINDOWS.find((x) => x.key === k); return w && mins >= w.from && mins < w.to; });

const bestScore = (b, lo) => fare(b) / (lo.price || 1) + hours(b) / (lo.hours || 1) + stopsOf(b) * 0.04;

/** Apply filters then sort. Pure, so it can run in useMemo. */
export function applyFiltersAndSort(list, filters, sortBy) {
  const buses = Array.isArray(list) ? list : [];
  const f = filters || EMPTY_FILTERS;
  const out = buses.filter((b) => {
    if (f.companies.length && !f.companies.includes(b.company_name)) return false;
    if (f.windows?.length && !inWindow(f.windows, minutesOf(b.start_time))) return false;
    if (f.arrWindows?.length && !inWindow(f.arrWindows, arrivalMin(b) % 1440)) return false;
    if (f.direct && stopsOf(b) > 0) return false;
    if (f.maxPrice != null && fare(b) > f.maxPrice) return false;
    if (f.maxHours != null && hours(b) > f.maxHours) return false;
    return true;
  });
  const lo = { price: Math.min(...buses.map(fare).filter(Boolean)), hours: Math.min(...buses.map(hours).filter(Boolean)) };
  const by = {
    best: (a, b) => bestScore(a, lo) - bestScore(b, lo),
    cheapest: (a, b) => fare(a) - fare(b) || minutesOf(a.start_time) - minutesOf(b.start_time),
    fastest: (a, b) => hours(a) - hours(b) || fare(a) - fare(b),
    earliest: (a, b) => minutesOf(a.start_time) - minutesOf(b.start_time) || fare(a) - fare(b),
    latest: (a, b) => minutesOf(b.start_time) - minutesOf(a.start_time) || fare(a) - fare(b),
    arrival: (a, b) => arrivalMin(a) - arrivalMin(b) || fare(a) - fare(b),
  }[sortBy] || (() => 0);
  return [...out].sort(by);
}

/* ---------- sort bar (flight style) ---------- */
export function SortBar({ buses, sortBy, setSortBy, currency = "$", before = null }) {
  const stats = useMemo(() => {
    const top = (k) => applyFiltersAndSort(buses, EMPTY_FILTERS, k)[0];
    return Object.fromEntries(SORTS.map((s) => [s.key, top(s.key)]));
  }, [buses]);
  if (!buses?.length) return null;
  return (
    <div className="m-sort" role="tablist" aria-label="Sort results">
      {before}
      {SORTS.map((s) => {
        const b = stats[s.key];
        return (
          <button key={s.key} type="button" role="tab" aria-selected={sortBy === s.key}
            className={`m-sort__tab${sortBy === s.key ? " is-on" : ""}`} onClick={() => setSortBy(s.key)}>
            <span className="m-sort__label">{s.label}</span>
            {b && (
              <span className="m-sort__meta">
                {s.key === "earliest" || s.key === "latest"
                  ? `${hhmm(minutesOf(b.start_time))} · ${currency}${fare(b).toFixed(0)}`
                  : s.key === "arrival"
                  ? `${hhmm(arrivalMin(b))}${dayShift(b) ? ` +${dayShift(b)}` : ""} · ${currency}${fare(b).toFixed(0)}`
                  : s.key === "fastest"
                  ? `${fmtDur(hours(b))} · ${currency}${fare(b).toFixed(0)}`
                  : `${currency}${fare(b).toFixed(0)} · ${fmtDur(hours(b))}`}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- filter panel ---------- */
export function BusFilters({ buses, filters, setFilters, resultCount, currency = "$", onClose }) {
  const list = useMemo(() => (Array.isArray(buses) ? buses : []), [buses]);
  const companies = useMemo(() => {
    const map = new Map();
    list.forEach((b) => {
      const c = map.get(b.company_name) || { name: b.company_name, count: 0, min: Infinity };
      c.count += 1; c.min = Math.min(c.min, fare(b));
      map.set(b.company_name, c);
    });
    return [...map.values()].sort((a, b) => a.min - b.min || a.name.localeCompare(b.name));
  }, [list]);
  const arrCounts = useMemo(() => Object.fromEntries(DEP_WINDOWS.map((w) => [w.key,
    list.filter((b) => { const m = arrivalMin(b) % 1440; return m >= w.from && m < w.to; }).length])), [list]);
  const windowCounts = useMemo(() => Object.fromEntries(DEP_WINDOWS.map((w) => [w.key,
    list.filter((b) => { const m = minutesOf(b.start_time); return m >= w.from && m < w.to; }).length])), [list]);
  const prices = list.map(fare);
  const pMin = prices.length ? Math.floor(Math.min(...prices)) : 0;
  const pMax = prices.length ? Math.ceil(Math.max(...prices)) : 0;
  const hs = list.map(hours);
  const hMin = hs.length ? Math.floor(Math.min(...hs)) : 0;
  const hMax = hs.length ? Math.ceil(Math.max(...hs)) : 0;
  const directCount = list.filter((b) => stopsOf(b) === 0).length;
  const active = activeCount(filters);

  const toggle = (key, value) => setFilters((f) => ({
    ...f, [key]: (f[key] || []).includes(value) ? f[key].filter((v) => v !== value) : [...(f[key] || []), value],
  }));

  return (
    <aside className="m-flt" aria-label="Filter results">
      <div className="m-flt__head">
        <h3>Filters</h3>
        {active > 0 && (
          <button type="button" className="m-flt__reset" onClick={() => setFilters(EMPTY_FILTERS)}>Clear all ({active})</button>
        )}
        {onClose && <button type="button" className="m-flt__close" onClick={onClose} aria-label="Close filters">✕</button>}
      </div>

      {[["windows", "Departure time", windowCounts], ["arrWindows", "Arrival time", arrCounts]].map(([key, title, counts]) => (
        <section className="m-flt__sec" key={key}>
          <h4>{title}</h4>
          <div className="m-flt__wins">
            {DEP_WINDOWS.map((w) => {
              const on = (filters[key] || []).includes(w.key);
              const n = counts[w.key];
              return (
                <button key={w.key} type="button" disabled={!n && !on} aria-pressed={on}
                  className={`m-flt__win${on ? " is-on" : ""}`} onClick={() => toggle(key, w.key)}>
                  <span aria-hidden="true">{w.icon}</span>
                  <b>{w.label}</b>
                  <small>{w.hint}</small>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <section className="m-flt__sec">
        <h4>Bus companies</h4>
        <ul className="m-flt__cos">
          {companies.map((c) => {
            const on = filters.companies.includes(c.name);
            return (
              <li key={c.name}>
                <label className={`m-flt__co${on ? " is-on" : ""}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle("companies", c.name)} />
                  <span className="m-flt__brand">
                    <OperatorBrand company={c.name} size="sm" showName={false} />
                    <span className="m-flt__coName">
                      <b>{c.name}</b>
                      <small>{c.count} {c.count === 1 ? "departure" : "departures"}</small>
                    </span>
                  </span>
                  <span className="m-flt__coPrice">{currency}{c.min.toFixed(0)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {directCount > 0 && directCount < list.length && (
        <section className="m-flt__sec">
          <label className="m-flt__switch">
            <span><b>Direct only</b><small>{directCount} without stops</small></span>
            <input type="checkbox" checked={filters.direct} onChange={() => setFilters((f) => ({ ...f, direct: !f.direct }))} />
            <i aria-hidden="true" />
          </label>
        </section>
      )}

      {pMax > pMin && (
        <section className="m-flt__sec">
          <h4>Max price <span className="m-flt__val">{currency}{filters.maxPrice ?? pMax}</span></h4>
          <input className="m-flt__range" type="range" min={pMin} max={pMax} step={1}
            value={filters.maxPrice ?? pMax}
            onChange={(e) => { const v = Number(e.target.value); setFilters((f) => ({ ...f, maxPrice: v >= pMax ? null : v })); }} />
          <div className="m-flt__ends"><span>{currency}{pMin}</span><span>{currency}{pMax}</span></div>
        </section>
      )}

      {hMax > hMin && (
        <section className="m-flt__sec">
          <h4>Max journey time <span className="m-flt__val">{fmtDur(filters.maxHours ?? hMax)}</span></h4>
          <input className="m-flt__range" type="range" min={hMin} max={hMax} step={0.5}
            value={filters.maxHours ?? hMax}
            onChange={(e) => { const v = Number(e.target.value); setFilters((f) => ({ ...f, maxHours: v >= hMax ? null : v })); }} />
          <div className="m-flt__ends"><span>{fmtDur(hMin)}</span><span>{fmtDur(hMax)}</span></div>
        </section>
      )}

      {onClose && (
        <div className="m-flt__foot">
          <button type="button" className="m-flt__clear" onClick={() => setFilters(EMPTY_FILTERS)} disabled={!active}>Clear all</button>
          <button type="button" className="m-flt__apply" onClick={onClose}>Show {resultCount} {resultCount === 1 ? "bus" : "buses"}</button>
        </div>
      )}
    </aside>
  );
}
