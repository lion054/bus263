import React from "react";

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

export const operatorFor = (company) => OPERATORS.find((o) => o.match.test(company || "")) || null;

/** Logo tile + name. `size`: "sm" (lists) or "md" (cards). */
export function OperatorBrand({ company, size = "md", showName = true }) {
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
