import React, { useEffect, useState } from "react";

/* Coach operators on the platform: logo, tile background and website. */
export const OPERATORS = [
  { match: /cag/i, name: "CAG Travellers Coaches", logo: "/operators/cag.png", url: "https://cagtours.co.zw" },
  { match: /road\s*wolf/i, name: "Road Wolf Coaches", logo: "/operators/road-wolf.png", url: "https://roadwolfcoaches.co.zw" },
  { match: /eagle\s*liner/i, name: "Eagle Liner", logo: "/operators/eagle-liner.png", url: "https://eaglelinercoaches.co.zw" },
  { match: /city\s*link/i, name: "CityLink Luxury Coaches", logo: "/operators/citylink.png", url: "https://www.citylinkcoaches.co.zw" },
  { match: /extra\s*city/i, name: "Extra City Luxury", logo: "/operators/extra-city.png", dark: true, url: "https://www.extracity.co.zw" },
  { match: /swiss\s*express/i, name: "Swiss Express", logo: "/operators/swiss-express.png", url: "https://swissexpress.co.za" },
  { match: /inter\s*africa/i, name: "Inter Africa Express", logo: "/operators/interafrica.png", url: "https://interafrica.co.zw" },
  { match: /executive/i, name: "Executive Coaches", logo: "/operators/executive-coaches.png", url: "https://www.executivecoaches.co.zw" },
];

/* Admin → Mobility → Bus companies: loaded once from the API; the list above is the offline fallback. */
let LIVE = null;
const listeners = new Set();
let loading = null;
export function loadOperators() {
  if (loading) return loading;
  loading = fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/mobility/operators`)
    .then((r) => r.json())
    .then((j) => {
      if (j?.status === "success" && Array.isArray(j.data) && j.data.length) {
        LIVE = j.data.map((o) => ({ ...o, terms: o.match || [] }));
        listeners.forEach((fn) => fn());
      }
    })
    .catch(() => {});
  return loading;
}

export const operatorFor = (company) => {
  const c = String(company || "").toLowerCase();
  if (LIVE) return LIVE.find((o) => o.terms.some((t) => t && c.includes(t))) || null;
  return OPERATORS.find((o) => o.match.test(company || "")) || null;
};

const useOperatorsVersion = () => {
  const [, setV] = useState(0);
  useEffect(() => {
    const fn = () => setV((v) => v + 1);
    listeners.add(fn);
    loadOperators();
    return () => listeners.delete(fn);
  }, []);
};

/** Logo tile + name. `size`: "sm" (lists) or "md" (cards). */
export function OperatorBrand({ company, size = "md", showName = true }) {
  useOperatorsVersion();
  const op = operatorFor(company);
  return (
    <span className={`m-op m-op--${size}`}>
      {op ? (
        <span className={`m-op__logo${op.dark ? " is-dark" : ""}`}>
          <img src={op.logo} alt={`${op.name} logo`} loading="lazy" decoding="async" />
        </span>
      ) : (
        <span className="m-op__logo m-op__logo--initials" aria-hidden="true">
          {(company || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase()}
        </span>
      )}
      {showName && <span className="m-op__name">{company}</span>}
    </span>
  );
}
