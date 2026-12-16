import { useEffect, useState } from "react";
import Container from "../../../bootstrap/Container";
import { cityKey, countryOf, photoFor } from "../../../lib/places";
import Icon from "../Icon";

// Zimbabwe first, then key SADC cross-border hubs. Order = display order.
const FEATURED = [
  { key: "victoria falls", note: "Mosi-oa-Tunya · the Smoke that Thunders", bg: "linear-gradient(135deg,#052e2b,#0f4c45 55%,#134e4a)" },
  { key: "harare", note: "Capital city", bg: "linear-gradient(135deg,#0f172a,#1e3a5f)" },
  { key: "bulawayo", note: "City of Kings", bg: "linear-gradient(135deg,#1c1917,#44403c)" },
  { key: "johannesburg", note: "Cross-border", bg: "linear-gradient(135deg,#111827,#374151)" },
  { key: "kariba", note: "Lake Kariba", bg: "linear-gradient(135deg,#082f49,#0c4a6e)" },
  { key: "gaborone", note: "Cross-border", bg: "linear-gradient(135deg,#1e1b4b,#312e81)" },
  { key: "lusaka", note: "Cross-border", bg: "linear-gradient(135deg,#27272a,#3f3f46)" },
  { key: "cape town", note: "Mother City", bg: "linear-gradient(135deg,#0c0a09,#292524)" },
  { key: "dar es salaam", note: "Indian Ocean coast", bg: "linear-gradient(135deg,#082f49,#0c4a6e)" },
];

export const pickDestination = (id) => window.dispatchEvent(new CustomEvent("bus:destination", { detail: { id } }));

const Destinations = () => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (!alive || !Array.isArray(res?.data)) return;
        const byKey = new Map(res.data.map((l) => [cityKey(l.name), l]));
        setItems(FEATURED.map((f) => byKey.get(f.key) && { ...f, loc: byKey.get(f.key) }).filter(Boolean));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!items.length) return null;

  return (
    <section className="m-section" id="destinations">
      <Container>
        <div className="m-section-head" data-reveal>
          <p className="m-kicker">Popular destinations</p>
          <h2 className="m-h2" style={{ marginTop: 10 }}>Across Zimbabwe and the SADC region</h2>
          <p className="m-lead">From Victoria Falls to Johannesburg, Gaborone and Lusaka — pick a destination and we'll find your bus.</p>
        </div>
        <div className="m-dest">
          {items.map((d, i) => (
            <button
              key={d.loc.id}
              type="button"
              className={`m-dest__item ${i === 0 ? "m-dest__item--feature" : ""}`}
              style={{ "--dest-bg": d.bg, "--i": i }}
              onClick={() => pickDestination(d.loc.id)}
              data-reveal
              data-haptic="medium"
              aria-label={`Find buses to ${d.loc.name}`}
            >
              {photoFor(d.loc.name) && (
                <img className="m-dest__img" src={photoFor(d.loc.name, i === 0 ? "lg" : "sm")} alt="" loading="lazy" decoding="async" />
              )}
              <i>
                <Icon name="arrow" />
              </i>
              <small>{i === 0 ? d.note : `${countryOf(d.loc.name)} · ${d.note}`}</small>
              <b>{d.loc.name.split(",")[0]}</b>
            </button>
          ))}
        </div>
      </Container>
    </section>
  );
};

export default Destinations;
