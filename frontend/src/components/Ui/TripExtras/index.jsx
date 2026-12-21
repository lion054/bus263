import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../Icon";
import { mobilityConfig } from "../../../lib/mobility";
import "./tripextras.css";

/*
 * Round trip by bus: you stay at the destination between the two buses.
 * Offer "Bus + car hire" (pre-filled for exactly those days) and "Bus + city pass",
 * only where that city has cars or passes on Bus263.
 */

const pad = (n) => String(n).padStart(2, "0");
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "2026-12-22" or "2026-12-22" + "1:30 PM" → Date (local time) */
export const atTime = (ymd, time) => {
  const [y, m, d] = String(ymd || "")
    .split("-")
    .map(Number);
  if (!y || !m || !d) return null;
  const t = String(time || "").match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i);
  let h = t ? Number(t[1]) : 10;
  const min = t ? Number(t[2]) : 0;
  if (t && t[3]) h = (h % 12) + (/p/i.test(t[3]) ? 12 : 0);
  return new Date(y, m - 1, d, h, min);
};

const short = (n = "") => String(n).split(",")[0];

const TripExtras = ({ destId, destName, arriveAt, leaveAt, newTab = false, title }) => {
  const [cfg, setCfg] = useState(null);
  const [name, setName] = useState(destName || "");
  useEffect(() => {
    let live = true;
    mobilityConfig()
      .then((c) => live && setCfg(c))
      .catch(() => {});
    if (!destName && destId)
      fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`)
        .then((r) => r.json())
        .then((r) => live && setName((r.data || []).find((l) => String(l.id) === String(destId))?.name || ""))
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [destId, destName]);
  if (!destId || !cfg) return null;

  const id = String(destId);
  const hasCars = (cfg.car_locations || []).map(String).includes(id);
  const hasPasses = (cfg.pass_locations || []).map(String).includes(id);

  // car from an hour after the bus arrives (on the hour) until 2 hours before the return bus
  let from = null;
  let to = null;
  if (arriveAt && leaveAt) {
    from = new Date(arriveAt.getTime() + 60 * 60e3);
    from.setMinutes(0, 0, 0);
    if (from.getTime() < arriveAt.getTime() + 30 * 60e3) from.setHours(from.getHours() + 1);
    to = new Date(leaveAt.getTime() - 2 * 60 * 60e3);
    to.setMinutes(0, 0, 0);
  }
  const carOk = hasCars && from && to && to - from >= 6 * 60 * 60e3;
  if (!carOk && !hasPasses) return null;

  const days = carOk ? Math.max(1, Math.round((to - from) / 864e5)) : 0;
  const city = short(name) || "your destination";
  const link = { target: newTab ? "_blank" : undefined, rel: newTab ? "noopener noreferrer" : undefined };
  const carUrl = carOk ? `/cars?${new URLSearchParams({ pickup: id, dropoff: id, from: local(from), to: local(to), chauffeur: 0 })}` : "";
  const passUrl = `/passes?${new URLSearchParams({ city: id, tab: "city" })}`;

  return (
    <section className="tx" aria-label={`Getting around ${city}`}>
      <div className="tx__head">
        <span className="tx__kicker">Round trip</span>
        <h3>{title || `Staying in ${city}? Get around while you're there`}</h3>
        <p>Your bus gets you there and back. Add a car or a city pass for the days in between.</p>
      </div>
      <div className="tx__opts">
        {carOk && (
          <Link className="tx__opt" to={carUrl} {...link}>
            <span className="tx__ico">
              <Icon name="bus" />
              <i>+</i>
              <Icon name="car" />
            </span>
            <span className="tx__txt">
              <b>Bus + car hire</b>
              <small>
                {city} · {days} day{days === 1 ? "" : "s"}, ready when you arrive
              </small>
            </span>
            <Icon name="arrow" className="tx__go" />
          </Link>
        )}
        {hasPasses && (
          <Link className="tx__opt" to={passUrl} {...link}>
            <span className="tx__ico">
              <Icon name="bus" />
              <i>+</i>
              <Icon name="pass" />
            </span>
            <span className="tx__txt">
              <b>Bus + city pass</b>
              <small>Unlimited local rides around {city}</small>
            </span>
            <Icon name="arrow" className="tx__go" />
          </Link>
        )}
      </div>
      {newTab && <p className="tx__note">Opens in a new tab, so your bus booking stays here.</p>}
    </section>
  );
};

export default TripExtras;
