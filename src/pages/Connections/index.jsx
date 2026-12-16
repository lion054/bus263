import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router-dom";
import { toast } from "react-toastify";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import { addDays, openStays } from "../../lib/stays";
import { addBusName, SearchInfoStore, setJourneyDepartureDate } from "../../redux/action/busAction";

const short = (n = "") => n.split(",")[0];
const dur = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${String(m).padStart(2, "0")}m` : ""}` : `${m}m`;
};
const day = (iso) =>
  new Date(iso).toLocaleDateString("en-ZW", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Harare" });
const ymdLabel = (ymd = "") => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 10)).toLocaleDateString("en-ZW", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
};
// "+1" style day-offset badge, like airline arrival times
const dayShift = (fromIso, toIso) => {
  const d = (s) => new Date(new Date(s).toLocaleDateString("en-CA", { timeZone: "Africa/Harare" })).getTime();
  const n = Math.round((d(toIso) - d(fromIso)) / 864e5);
  return n > 0 ? `+${n}` : "";
};

// Booking is one bus at a time (seat → checkout), so each leg goes through the normal flow.
// Progress is remembered per itinerary so the traveller can return for bus 2.
const progressKey = (c) => `conn:${c.legs.map((l) => `${l.subtrip_id}@${l.journeydate}`).join("|")}`;

const SORTS = [
  { id: "best", label: "Best", fn: (a, b) => a.total_minutes + a.total_fare * 20 - (b.total_minutes + b.total_fare * 20) },
  { id: "cheap", label: "Cheapest", fn: (a, b) => a.total_fare - b.total_fare || a.total_minutes - b.total_minutes },
  { id: "fast", label: "Fastest", fn: (a, b) => a.total_minutes - b.total_minutes || a.total_fare - b.total_fare },
];
const WAITS = [
  { id: 0, label: "Any wait" },
  { id: 4 * 60, label: "Wait under 4h" },
  { id: 12 * 60, label: "Under 12h" },
];

const Connections = () => {
  const { webSettingData } = useSelector((s) => s.busLists);
  const dispatch = useDispatch();
  const history = useHistory();
  const [state] = useState(() => JSON.parse(localStorage.getItem("connectionResults") || "null"));
  const [sort, setSort] = useState("best");
  const [maxWait, setMaxWait] = useState(0);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);
  const userProfileInfo = JSON.parse(localStorage.getItem("userProfileInfo") || "null");

  const sym = webSettingData?.currency_symbol || "$";
  const money = (v) => `${sym}${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

  useEffect(() => {
    if (!state?.data?.length) history.replace("/");
  }, [state, history]);

  const all = state?.data || [];
  const stats = useMemo(
    () =>
      Object.fromEntries(
        SORTS.map((s) => {
          const top = [...all].sort(s.fn)[0];
          return [s.id, top ? `${money(top.total_fare)} · ${dur(top.total_minutes)}` : ""];
        })
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, sym]
  );
  const list = useMemo(
    () => all.filter((c) => !maxWait || c.layover_minutes <= maxWait).sort(SORTS.find((s) => s.id === sort).fn),
    [all, sort, maxWait]
  );

  const bookLeg = async (conn, idx) => {
    const leg = conn.legs[idx];
    if (busy) return;
    setBusy(`${progressKey(conn)}#${idx}`);
    const fd = new FormData();
    fd.append("pick_location_id", leg.pick_location_id);
    fd.append("drop_location_id", leg.drop_location_id);
    fd.append("journeydate", leg.journeydate);
    const searchInfo = { pickLocation: String(leg.pick_location_id), dropLocation: String(leg.drop_location_id), journeydate: leg.journeydate, returnDate: "" };
    try {
      const res = await (await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`, { method: "POST", body: fd })).json();
      const bus = (res?.data || []).filter((t) => Number(t.tripid) === leg.trip_id);
      if (res.status !== "success" || !bus.length) {
        toast.error("That bus is no longer available. Please search again.");
        return;
      }
      const prev = JSON.parse(localStorage.getItem(progressKey(conn)) || "{}");
      localStorage.setItem(progressKey(conn), JSON.stringify({ ...prev, [idx]: Date.now() }));
      localStorage.setItem("searchInfo", JSON.stringify(searchInfo));
      dispatch(SearchInfoStore(searchInfo));
      dispatch(setJourneyDepartureDate(new Date(leg.departs_at)));
      dispatch(addBusName(bus));
      history.push("/booking");
    } catch (e) {
      toast.error("Could not load this bus. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  if (!all.length) return null;
  const { from, to, journeydate } = state;

  return (
    <Layout title="Connecting buses" userProfileInfo={userProfileInfo}>
      <div className="m-fx">
        <div className="m-fx__bar">
          <Container>
            <div className="m-fx__route">
              <b>{short(from)}</b>
              <Icon name="arrow" />
              <b>{short(to)}</b>
              <span>
                {ymdLabel(journeydate)} · 1 adult · one way
              </span>
              <button type="button" className="m-fx__edit" onClick={() => history.push("/#search")}>
                <Icon name="search" /> Change search
              </button>
            </div>
          </Container>
        </div>

        <Container>
          <div className="m-fx__layout">
            <aside className="m-fx__filters">
              <h3>Stops</h3>
              <label className="m-fx__check is-off">
                <input type="checkbox" disabled /> Direct <small>none this day</small>
              </label>
              <label className="m-fx__check">
                <input type="checkbox" checked readOnly /> 1 change <small>from {money(Math.min(...all.map((c) => c.total_fare)))}</small>
              </label>
              <h3>Change-over time</h3>
              {WAITS.map((w) => (
                <label key={w.id} className="m-fx__check">
                  <input type="radio" name="wait" checked={maxWait === w.id} onChange={() => setMaxWait(w.id)} /> {w.label}
                </label>
              ))}
              <p className="m-fx__hint">
                Changes leave at least 45 min and at most {state.max_layover_hours || 32}h between buses.
              </p>
            </aside>

            <div className="m-fx__results">
              <div className="m-fx__tabs" role="tablist">
                {SORTS.map((s) => (
                  <button key={s.id} type="button" role="tab" aria-selected={sort === s.id} className={sort === s.id ? "is-on" : ""} onClick={() => setSort(s.id)} data-haptic="light">
                    <b>{s.label}</b>
                    <span>{stats[s.id]}</span>
                  </button>
                ))}
              </div>

              <p className="m-fx__count">
                {list.length} of {all.length} results · no direct bus on this date, showing trips with one change
              </p>

              {list.map((c, i) => {
                const key = progressKey(c);
                const started = JSON.parse(localStorage.getItem(key) || "{}");
                const [a, b] = c.legs;
                const isOpen = open === key;
                const span = new Date(b.arrives_at) - new Date(a.departs_at);
                const hubAt = ((new Date(a.arrives_at) - new Date(a.departs_at)) / span) * 100;
                const hubOut = ((new Date(b.departs_at) - new Date(a.departs_at)) / span) * 100;
                return (
                  <article key={key} className={`m-fx__card ${isOpen ? "is-open" : ""}`} data-reveal style={{ "--i": i }}>
                    {i === 0 && sort === "best" && <span className="m-fx__badge">Best option</span>}
                    <button type="button" className="m-fx__row" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen} data-haptic="light">
                      <div className="m-fx__op">
                        <span className="m-fx__logo"><Icon name="ticket" /></span>
                        <span>{a.company === b.company ? a.company : `${a.company} + ${b.company}`}</span>
                      </div>
                      <div className="m-fx__end">
                        <b>{a.departs}</b>
                        <span>{short(a.from)}</span>
                      </div>
                      <div className="m-fx__line">
                        <span className="m-fx__dur">{dur(c.total_minutes)}</span>
                        <div className="m-fx__track">
                          <i style={{ left: `${hubAt}%`, width: `${Math.max(2, hubOut - hubAt)}%` }} />
                        </div>
                        <span className="m-fx__stops">1 change · {short(c.hub.name)} {dur(c.layover_minutes)}</span>
                      </div>
                      <div className="m-fx__end">
                        <b>
                          {b.arrives}
                          {dayShift(a.departs_at, b.arrives_at) && <sup>{dayShift(a.departs_at, b.arrives_at)}</sup>}
                        </b>
                        <span>{short(b.to)}</span>
                      </div>
                      <div className="m-fx__price">
                        <b>{money(c.total_fare)}</b>
                        <span>{c.available_seat} seats left</span>
                        <span className="m-fx__more">{isOpen ? "Hide" : "Select"} <Icon name="arrow" /></span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="m-fx__detail">
                        {[a, b].map((leg, li) => (
                          <div key={li}>
                            <div className="m-fx__seg">
                              <div className="m-fx__segtimes">
                                <b>{leg.departs}</b>
                                <span>{dur(Math.round((new Date(leg.arrives_at) - new Date(leg.departs_at)) / 6e4))}</span>
                                <b>{leg.arrives}</b>
                              </div>
                              <div className="m-fx__segline"><i /><i /></div>
                              <div className="m-fx__segplaces">
                                <div>
                                  <b>{short(leg.from)}</b> <span>{day(leg.departs_at)}</span>
                                </div>
                                <p>
                                  Bus {li + 1} · {leg.company} · {leg.fleet} · {money(leg.adult_fair)}
                                </p>
                                <div>
                                  <b>{short(leg.to)}</b> <span>{day(leg.arrives_at)}</span>
                                </div>
                              </div>
                              <div className="m-fx__segact">
                                {li === 0 ? (
                                  <button type="button" className="m-btn" onClick={() => bookLeg(c, 0)} disabled={!!busy} data-haptic="medium">
                                    {busy === `${key}#0` ? "Loading…" : started[0] ? "Book bus 1 again" : `Book bus 1 · ${money(leg.adult_fair)}`}
                                  </button>
                                ) : (
                                  <>
                                    <p className="m-fx__secure">
                                      Pay <b>{money(leg.adult_fair)}</b> to secure your connecting ride
                                    </p>
                                    <button type="button" className="m-btn m-btn--dark" onClick={() => bookLeg(c, 1)} disabled={!!busy} data-haptic="medium">
                                      {busy === `${key}#1` ? "Loading…" : started[1] ? "Secure again" : "Secure connection"}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            {li === 0 && (
                              <div className="m-fx__layover">
                                <Icon name="clock" /> {dur(c.layover_minutes)} change-over in {short(c.hub.name)}
                                {dayShift(a.arrives_at, b.departs_at) && (
                                  <>
                                    {" · overnight"}
                                    <button
                                      type="button"
                                      className="m-fx__stay"
                                      onClick={() => openStays({ name: c.hub.name, checkin: new Date(a.arrives_at), checkout: new Date(b.departs_at), adults: 1 })}
                                    >
                                      <Icon name="bed" /> Find a room in {short(c.hub.name)}
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                        <p className="m-fx__note">Each bus is its own e-ticket. Book bus 1 first, then come back here to secure bus 2.</p>
                      </div>
                    )}
                  </article>
                );
              })}
              {!list.length && <p className="m-fx__count">No connections match these filters.</p>}
              <aside className="m-fx__stays">
                <span className="m-fx__logo"><Icon name="bed" /></span>
                <div>
                  <b>Staying in {short(to)}?</b>
                  <p>Hotels, guesthouses and BnBs for your arrival, from our partners.</p>
                </div>
                <div className="m-fx__stays-btns">
                  <button type="button" className="m-btn m-btn--ghost" onClick={() => openStays({ name: to, checkin: new Date(all[0].legs[1].arrives_at), checkout: addDays(new Date(all[0].legs[1].arrives_at), 2), adults: 1 }, "homes")}>
                    Homes &amp; BnBs
                  </button>
                  <button type="button" className="m-btn" onClick={() => openStays({ name: to, checkin: new Date(all[0].legs[1].arrives_at), checkout: addDays(new Date(all[0].legs[1].arrives_at), 2), adults: 1 })}>
                    Find hotels
                  </button>
                </div>
              </aside>
            </div>
          </div>
        </Container>
      </div>
    </Layout>
  );
};

export default Connections;
