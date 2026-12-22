import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useHistory } from "react-router-dom";
import { toast } from "react-toastify";
import L from "leaflet";
import touchFriendly from "../../lib/mapGestures";
import "leaflet/dist/leaflet.css";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import { CITY_COORDS, cityKey, distanceKm } from "../../lib/places";
import { flightUrl, money, toWhatsApp } from "../../lib/mobility";
import { addBusName, SearchInfoStore, setJourneyDepartureDate } from "../../redux/action/busAction";
import "./tripplan.css";

/*
 * Trip plan: no bus (or pair of buses) goes the whole way, so show how far buses get,
 * the part still to plan, and ways to cover it, on an OpenStreetMap map.
 * Data comes from /triplist/coverage (stored by the search form in localStorage "tripPlan").
 */

const API = process.env.REACT_APP_API_MODULE_DOMAIN;
const short = (n = "") => String(n).split(",")[0];
const at = (name) => CITY_COORDS[cityKey(name)] || null;
const parseYnj = (s = "") => {
  const [y, m, d] = String(s).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date();
};
const toYnj = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const toYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const km = (n) => `${Math.round(n / 10) * 10 > 0 ? (Math.round(n / 10) * 10).toLocaleString("en-US") : Math.round(n)} km`;

/** Every way to get closer: bus as far as X, a gap X → Y, then (maybe) a bus Y → destination. Shortest gap first. */
export const buildPlans = (cov) => {
  if (!cov?.from || !cov?.to) return [];
  const O = at(cov.from.name);
  const D = at(cov.to.name);
  if (!O || !D) return [];
  const total = distanceKm(O, D);
  const xs = [{ ...cov.from, fare: 0, legs: [] }, ...(cov.reach || [])].filter((x) => at(x.name));
  const ys = [{ ...cov.to, fare: 0, legs: [] }, ...(cov.into || [])].filter((y) => at(y.name));
  const byX = new Map();
  xs.forEach((x) =>
    ys.forEach((y) => {
      if (x.id === cov.from.id && y.id === cov.to.id) return; // that's "no bus at all"
      const gap = x.id === y.id ? 0 : distanceKm(at(x.name), at(y.name));
      if (gap >= total * 0.97) return; // doesn't get you meaningfully closer
      const plan = { x, y, gap, total, fare: x.fare + y.fare, legs: x.legs.length + y.legs.length };
      const key = `${x.id}`;
      const cur = byX.get(key);
      if (!cur || gap < cur.gap - 1 || (Math.abs(gap - cur.gap) <= 1 && plan.fare < cur.fare)) byX.set(key, plan);
    }),
  );
  return [...byX.values()].sort((a, b) => a.gap - b.gap || a.legs - b.legs || a.fare - b.fare).slice(0, 4);
};

// Road shape from the public OSRM demo (fair use); straight line if it's slow or down.
const roadCache = {};
const roadLine = async (a, b) => {
  const key = `${a.join()}|${b.join()}`;
  if (roadCache[key]) return roadCache[key];
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=simplified&geometries=geojson`, {
      signal: ctrl.signal,
    });
    clearTimeout(t);
    const j = await r.json();
    const coords = j?.routes?.[0]?.geometry?.coordinates;
    if (coords?.length > 1) return (roadCache[key] = coords.map(([lon, lat]) => [lat, lon]));
  } catch (e) {}
  return (roadCache[key] = [a, b]);
};

const pin = (kind, label) =>
  L.divIcon({
    className: "tp-pin-wrap",
    html: `<span class="tp-pin tp-pin--${kind}"></span><span class="tp-pin__label">${label.replace(/</g, "&lt;")}</span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

const PlanMap = ({ plan, cov }) => {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    if (!box.current || map.current) return;
    map.current = L.map(box.current, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
    touchFriendly(map.current);
    L.control.zoom({ position: L.Browser.mobile ? "topright" : "bottomright" }).addTo(map.current);
    L.tileLayer(process.env.REACT_APP_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    // let the page scroll past the map; zoom with the buttons, or click the map first
    map.current.on("click", () => map.current.scrollWheelZoom.enable());
    map.current.on("mouseout", () => map.current.scrollWheelZoom.disable());
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || !plan) return;
    let live = true;
    const g = layer.current;
    g.clearLayers();
    const O = at(cov.from.name);
    const D = at(cov.to.name);
    const X = at(plan.x.name);
    const Y = at(plan.y.name);
    map.current.fitBounds(L.latLngBounds([O, D, X, Y]), { padding: [60, 60], maxZoom: 8 });

    const segs = [];
    plan.x.legs.forEach((l) => segs.push({ a: at(l.from_name), b: at(l.to_name), bus: true }));
    if (plan.gap > 0) segs.push({ a: X, b: Y, bus: false });
    plan.y.legs.forEach((l) => segs.push({ a: at(l.from_name), b: at(l.to_name), bus: true }));

    (async () => {
      const lines = await Promise.all(segs.filter((s) => s.a && s.b).map(async (s) => ({ ...s, line: await roadLine(s.a, s.b) })));
      if (!live) return;
      const all = [];
      lines.forEach((s) => {
        all.push(...s.line);
        if (s.bus) {
          L.polyline(s.line, { color: "#fff", weight: 10, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(g);
          const p = L.polyline(s.line, { color: "#e60505", weight: 5, lineCap: "round", lineJoin: "round", className: "tp-draw" }).addTo(g);
          p.getElement()?.setAttribute("pathLength", "1");
        } else {
          L.polyline(s.line, { color: "#475569", weight: 4, opacity: 0.85, dashArray: "1 11", lineCap: "round", className: "tp-gap" }).addTo(g);
        }
      });
      const stops = [
        [O, "start", short(cov.from.name)],
        ...(plan.x.id !== cov.from.id ? [[X, "change", short(plan.x.name)]] : []),
        ...(plan.y.id !== cov.to.id && plan.y.id !== plan.x.id ? [[Y, "change", short(plan.y.name)]] : []),
        [D, "end", short(cov.to.name)],
      ];
      stops.forEach(([p, kind, label]) => L.marker(p, { icon: pin(kind, label), keyboard: false }).addTo(g));
      if (all.length) map.current.flyToBounds(L.latLngBounds(all), { padding: [60, 60], maxZoom: 8, duration: 0.6 });
    })();
    return () => {
      live = false;
    };
  }, [plan, cov]);

  return <div ref={box} className="tp-map" role="img" aria-label={`Map of ${short(cov.from.name)} to ${short(cov.to.name)}`} />;
};

const TripPlan = () => {
  const history = useHistory();
  const dispatch = useDispatch();
  const { contactInfoData } = useSelector((s) => s.busLists);
  const [cov] = useState(() => JSON.parse(localStorage.getItem("tripPlan") || "null"));
  const [pick, setPick] = useState(0);
  const [date, setDate] = useState(() => parseYnj(cov?.journeydate));
  const [busy, setBusy] = useState("");
  const plans = useMemo(() => buildPlans(cov), [cov]);
  const plan = plans[pick];
  const wa = toWhatsApp(contactInfoData?.contact);
  const userProfileInfo = JSON.parse(localStorage.getItem("userProfileInfo") || "null");

  useEffect(() => {
    if (!cov?.from) history.replace("/");
  }, [cov, history]);
  if (!cov?.from) return null;

  const from = short(cov.from.name);
  const to = short(cov.to.name);

  // a bus leg goes through the normal search → seats → checkout flow
  const findBuses = async (leg) => {
    const fd = new FormData();
    fd.append("pick_location_id", leg.from);
    fd.append("drop_location_id", leg.to);
    fd.append("journeydate", toYnj(date));
    setBusy(`${leg.from}-${leg.to}`);
    try {
      const r = await (await fetch(`${API}/triplist`, { method: "POST", body: fd })).json();
      if (r.status !== "success") {
        toast.info(`No bus from ${short(leg.from_name)} to ${short(leg.to_name)} on ${date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}. Try another day.`);
        return;
      }
      const info = { pickLocation: leg.from, dropLocation: leg.to, journeydate: toYnj(date), returnDate: "" };
      localStorage.setItem("searchInfo", JSON.stringify(info));
      dispatch(SearchInfoStore(info));
      dispatch(setJourneyDepartureDate(date));
      dispatch(addBusName(r.data));
      history.push("/booking");
    } catch (e) {
      toast.error("Couldn't load buses. Check your connection and try again.");
    } finally {
      setBusy("");
    }
  };

  const shift = (n) => {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (d >= today) setDate(d);
  };

  const BusLeg = ({ l }) => (
    <li className="tp-step tp-step--bus">
      <span className="tp-step__dot">
        <Icon name="bus" />
      </span>
      <div className="tp-step__body">
        <span className="tp-step__kicker">Bus · bookable on Bus263</span>
        <b>
          {short(l.from_name)} <Icon name="arrow" /> {short(l.to_name)}
        </b>
        <span className="tp-step__meta">
          {l.company} · from {money(l.fare)}
        </span>
        <button type="button" className="m-btn tp-step__cta" onClick={() => findBuses(l)} disabled={!!busy}>
          {busy === `${l.from}-${l.to}` ? "Finding buses…" : "See buses & seats"}
        </button>
      </div>
    </li>
  );

  const gapFrom = plan ? short(plan.x.name) : "";
  const gapTo = plan ? short(plan.y.name) : "";
  const covered = plan ? Math.max(0, Math.min(100, Math.round(((plan.total - plan.gap) / plan.total) * 100))) : 0;
  const ymd = toYmd(date);

  return (
    <Layout title={`${from} to ${to} · trip plan`} userProfileInfo={userProfileInfo}>
      <section className="tp">
        <Container>
          <Link to="/" className="tp-back">
            <Icon name="arrowLeft" /> New search
          </Link>
          <header className="tp-head">
            <h1>
              {from} <span className="tp-head__arrow">→</span> {to}
            </h1>
            {plan ? (
              <>
                <p>
                  No bus goes the whole way yet. Buses take you <b>{covered}%</b> of the way, as far as <b>{gapFrom}</b>. Here's how to cover the last {km(plan.gap)}.
                </p>
                <div className="tp-meter" aria-label={`${covered}% of the trip by bus`}>
                  <span style={{ width: `${covered}%` }} />
                  <em style={{ left: `${covered}%` }}>{km(plan.gap)} to plan</em>
                </div>
              </>
            ) : (
              <p>We don't have buses on this route yet. Ask us and we'll help you plan it.</p>
            )}
          </header>

          <div className="tp-grid">
            <aside className="tp-panel">
              <div className="tp-date">
                <span>Travel date</span>
                <div>
                  <button type="button" onClick={() => shift(-1)} aria-label="Day before">
                    <Icon name="chevronLeft" />
                  </button>
                  <b>{date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</b>
                  <button type="button" onClick={() => shift(1)} aria-label="Next day">
                    <Icon name="chevronRight" />
                  </button>
                </div>
              </div>

              {plan && (
                <ol className="tp-steps">
                  <li className="tp-step tp-step--start">
                    <span className="tp-step__dot" />
                    <div className="tp-step__body">
                      <b>{from}</b>
                    </div>
                  </li>
                  {plan.x.legs.map((l) => (
                    <BusLeg key={`x${l.from}-${l.to}`} l={l} />
                  ))}
                  {plan.gap > 0 && (
                    <li className="tp-step tp-step--gap">
                      <span className="tp-step__dot">
                        <Icon name="route" />
                      </span>
                      <div className="tp-step__body">
                        <span className="tp-step__kicker tp-step__kicker--gap">Not covered by bus yet · about {km(plan.gap)}</span>
                        <b>
                          {gapFrom} <Icon name="arrow" /> {gapTo}
                        </b>
                        <div className="tp-ways">
                          {plan.x.iata && plan.y.iata && (
                            <a className="tp-way" href={flightUrl({ from: plan.x.iata, to: plan.y.iata, depart: ymd, adults: 1 })} target="_blank" rel="noopener noreferrer">
                              <Icon name="plane" />
                              <span>
                                <b>Fly</b> {plan.x.iata} → {plan.y.iata}
                              </span>
                            </a>
                          )}
                          <Link className="tp-way" to="/?tab=car#search">
                            <Icon name="car" />
                            <span>
                              <b>Hire a car</b> in {gapFrom}
                            </span>
                          </Link>
                          {wa && (
                            <a
                              className="tp-way"
                              href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi Bus263, I'm going ${from} to ${to}. Buses get me to ${gapFrom}. Can you help with ${gapFrom} to ${gapTo}?`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <WhatsAppGlyph />
                              <span>
                                <b>Ask us</b> to plan it
                              </span>
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  )}
                  {plan.y.legs.map((l) => (
                    <BusLeg key={`y${l.from}-${l.to}`} l={l} />
                  ))}
                  <li className="tp-step tp-step--end">
                    <span className="tp-step__dot" />
                    <div className="tp-step__body">
                      <b>{to}</b>
                    </div>
                  </li>
                </ol>
              )}

              {plans.length > 1 && (
                <div className="tp-alts">
                  <span className="tp-alts__title">Other ways to get closer</span>
                  {plans.map((p, i) => (
                    <button key={p.x.id + "-" + p.y.id} type="button" className={`tp-alt${i === pick ? " is-on" : ""}`} onClick={() => setPick(i)} aria-pressed={i === pick}>
                      <span>
                        <b>Bus to {short(p.x.name)}</b>
                        {p.y.id !== cov.to.id && <> · then bus from {short(p.y.name)}</>}
                      </span>
                      <em>{p.gap > 0 ? `${km(p.gap)} left` : "all by bus"}</em>
                    </button>
                  ))}
                </div>
              )}
            </aside>

            <div className="tp-mapwrap">
              {plan ? <PlanMap plan={plan} cov={cov} /> : <div className="tp-map tp-map--empty" />}
              <div className="tp-legend" aria-hidden="true">
                <span>
                  <i className="tp-legend__bus" /> By bus
                </span>
                <span>
                  <i className="tp-legend__gap" /> Still to plan
                </span>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </Layout>
  );
};

export default TripPlan;
