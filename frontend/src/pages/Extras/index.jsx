import { useEffect, useMemo, useState } from "react";
import { Link, useHistory } from "react-router-dom";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import { fmtDate, fmtTime } from "../../lib/mobility";
import { addExtra, extrasTotal, getExtras, getPlan, money, onExtras, PLANS, quoteExtra, removeExtra, setTripPlan, tripContext, ymd } from "../../lib/tripExtras";

/*
 * Step 2 of a bus booking (Seats → Extras → Details & payment → E-ticket), like adding a hotel or a car after
 * choosing a flight: airport transfers, day passes, kombi route passes and cars in the city the bus arrives in.
 * Everything added is paid together with the ticket in one payment and appears on the same e-ticket.
 */

const API = process.env.REACT_APP_API_MODULE_DOMAIN;
const ROUTE_DAYS = { day: 1, week: 5, month: 20 };
const ROUTE_LABEL = { day: "Day", week: "Week", month: "Month" };
const dayName = (d) => fmtDate(d);
const time = (d) => fmtTime(d);
const local = (d) => `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:00`;
const plusDays = (day, n) => {
  const [y, m, dd] = day.split("-").map(Number);
  const d = new Date(y, m - 1, dd + n);
  return ymd(d);
};

const Section = ({ icon, title, sub, children }) => (
  <section className="m-x__sec">
    <header className="m-x__sechead">
      <span className="m-x__secicon">
        <Icon name={icon} />
      </span>
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </header>
    {children}
  </section>
);

const AddButton = ({ added, busy, onAdd, onRemove, label = "Add" }) =>
  added ? (
    <button type="button" className="m-x__add is-on" onClick={onRemove}>
      <Icon name="check" /> Added
    </button>
  ) : (
    <button type="button" className="m-x__add" onClick={onAdd} disabled={busy}>
      {busy ? "Pricing…" : (
        <>
          <Icon name="plus" /> {label}
        </>
      )}
    </button>
  );

const Extras = () => {
  const history = useHistory();
  const ctx = useMemo(tripContext, []);
  const [items, setItems] = useState(getExtras);
  const [plan, setPlan] = useState(getPlan);
  const [passes, setPasses] = useState(null);
  const [routes, setRoutes] = useState(null);
  const [cars, setCars] = useState(null);
  const [carDays, setCarDays] = useState(3);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null); // transfer form open
  const [form, setForm] = useState({});
  const [route, setRoute] = useState({ id: "", period: "week" });
  const [dayCount, setDayCount] = useState({});

  useEffect(
    () =>
      onExtras(() => {
        setItems(getExtras());
        setPlan(getPlan());
      }),
    [],
  );
  // one product per trip: switching keeps only what belongs to the new choice
  const choose = (k) => {
    getExtras()
      .filter((x) => k === "bus" || (k === "pass" ? x.kind !== "pass" : x.kind !== "car"))
      .forEach((x) => removeExtra(x.id));
    setTripPlan(k);
  };

  // car from an hour after the bus arrives until 3 hours before the return bus (or N days)
  const carPeriod = useMemo(() => {
    if (!ctx) return null;
    const from = new Date(ctx.arrive);
    from.setMinutes(0, 0, 0);
    from.setHours(from.getHours() + 1);
    let to = ctx.leave ? new Date(ctx.leave.getTime() - 3 * 3600e3) : new Date(from.getTime() + carDays * 864e5);
    if (to - from < 12 * 3600e3) to = new Date(from.getTime() + 864e5);
    to.setMinutes(0, 0, 0);
    return { from: local(from), to: local(to) };
  }, [ctx, carDays]);

  useEffect(() => {
    if (!ctx) return;
    let live = true;
    const get = (u) => fetch(`${API}${u}`).then((r) => r.json()).catch(() => ({}));
    get("/mobility/passes").then((r) => live && setPasses((r.data || []).filter((p) => Number(p.location_id) === ctx.city && p.period !== "Commute")));
    get(`/mobility/city-routes?city=${ctx.city}`).then((r) => live && setRoutes((r.data || []).filter((x) => Number(x.location_id) === ctx.city)));
    return () => {
      live = false;
    };
  }, [ctx]);

  useEffect(() => {
    if (!ctx || !carPeriod) return;
    let live = true;
    fetch(`${API}/mobility/cars?${new URLSearchParams({ pickup: ctx.city, dropoff: ctx.city, ...carPeriod })}`)
      .then((r) => r.json())
      .then((r) => live && setCars((r.data || []).filter((c) => c.available && Number(c.quote?.total) > 0 && !(c.quote?.lines || []).some((l) => l.on_request))))
      .catch(() => live && setCars([]));
    return () => {
      live = false;
    };
  }, [ctx, carPeriod]);

  const loaded = passes !== null && routes !== null && cars !== null;
  const showPass = plan === "pass";
  const showCar = plan === "car";
  const transfers = showPass ? (passes || []).filter((p) => p.period === "Transfer") : [];
  const cityPasses = showPass ? (passes || []).filter((p) => p.period !== "Transfer") : [];
  const carList = showCar && ctx?.leave ? cars || [] : [];
  const nothing = loaded && !(passes || []).length && !(routes || []).length && !(cars || []).length;

  // nothing to add in this city: straight to checkout
  useEffect(() => {
    if (!ctx || nothing) history.replace("/checkout");
  }, [ctx, nothing, history]);

  if (!ctx) return null;
  const has = (id) => items.some((x) => x.id === id);
  const total = extrasTotal(items);

  const add = async (id, kind, details, title, sub, extra = {}, errId = id) => {
    setBusy(id);
    setError(null);
    try {
      const q = await quoteExtra(kind, details);
      addExtra({ id, kind, details, title, sub: sub || q.summary, amount: q.amount, deposit: q.deposit || 0, ...extra });
      setOpen(null);
    } catch (e) {
      setError({ id: errId, text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const tierFrom = (p) => (p.tiers?.length ? Math.min(...p.tiers.map((t) => Number(t.price))) : Number(p.price));
  const routePrice = (fare, period) => Math.round((Number(fare) * 2 * ROUTE_DAYS[period] + 1) * 100) / 100;
  const pickedRoute = (routes || []).find((r) => String(r.id) === String(route.id));

  return (
    <Layout title="Add to your trip" description="Add an airport transfer, a city pass or a car to your bus ticket.">
      <div className="m-co m-x">
        <div className="m-co__wrap">
          <nav className="m-co__progress" aria-label="Booking progress">
            <span className="is-done">Seats</span>
            <span className="is-now">Extras</span>
            <span>Details &amp; payment</span>
            <span>E-ticket</span>
          </nav>

          <div className="m-x__hero">
            <button type="button" className="m-x__back" onClick={() => history.goBack()} aria-label="Back to seats">
              <Icon name="chevronLeft" />
            </button>
            <div>
              <p className="m-x__kicker">Arriving in {ctx.cityName}</p>
              <h1>{plan === "car" ? "Add your car" : plan === "pass" ? "Add your pass or transfer" : "Your trip"}</h1>
              <p className="m-x__lead">
                {dayName(ctx.arrive)}, {time(ctx.arrive)}
                {ctx.stand ? ` at ${ctx.stand}` : ""}. Anything you add is paid with your ticket in one payment and appears on the same e-ticket.
              </p>
            </div>
          </div>

          <div className="m-plan m-plan--x" role="radiogroup" aria-label="What to book">
            {PLANS.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={plan === x.id} className={`m-plan__opt${plan === x.id ? " is-on" : ""}`} onClick={() => choose(x.id)}>
                <span className="m-plan__icons" aria-hidden="true">
                  <Icon name="bus" />
                  {x.icon && (
                    <>
                      <i>+</i>
                      <Icon name={x.icon} />
                    </>
                  )}
                </span>
                <b>{x.label}</b>
                <small>{x.id === "car" && !ctx.leave ? "Book a return trip to add a car" : x.hint}</small>
              </button>
            ))}
          </div>

          <div className="m-x__layout">
            <div className="m-x__main">
              {!loaded && (
                <div className="m-x__skel" aria-busy="true">
                  <span />
                  <span />
                  <span />
                </div>
              )}

              {loaded && plan === "bus" && (
                <div className="m-x__note">
                  <Icon name="ticket" />
                  <div>
                    <b>Just your bus ticket</b>
                    <p>Need to get around {ctx.cityName}? Choose Bus + Pass for an airport transfer or a city pass{ctx.leave ? ", or Bus + Car to hire a car" : ""}. Everything is paid in one go.</p>
                  </div>
                </div>
              )}
              {loaded && showCar && !ctx.leave && (
                <div className="m-x__note">
                  <Icon name="car" />
                  <div>
                    <b>Car hire comes with return trips</b>
                    <p>
                      The car is collected when your bus arrives and returned before your bus home. <Link to="/">Search for a return trip</Link> to add a car, or choose Bus + Pass.
                    </p>
                  </div>
                </div>
              )}
              {loaded && showCar && ctx.leave && !carList.length && (
                <div className="m-x__note">
                  <Icon name="car" />
                  <div>
                    <b>No cars free in {ctx.cityName} for these dates</b>
                    <p>Try Bus + Pass, or other dates.</p>
                  </div>
                </div>
              )}
              {loaded && showPass && !transfers.length && !cityPasses.length && !(routes || []).length && (
                <div className="m-x__note">
                  <Icon name="pass" />
                  <div>
                    <b>No passes in {ctx.cityName} yet</b>
                    <p>We&apos;re adding transfers and city passes city by city.</p>
                  </div>
                </div>
              )}
              {loaded && transfers.length > 0 && (
                <Section icon="plane" title="Airport transfers" sub={`A driver between ${ctx.cityName} and the airport, at a fixed price.`}>
                  <div className="m-x__list">
                    {transfers.map((p) => {
                      const id = `pass-${p.id}`;
                      const f = form[id] || { date: ctx.arriveDay, pax: ctx.pax, line: "" };
                      const set = (k) => (e) => setForm({ ...form, [id]: { ...f, [k]: e.target.value } });
                      return (
                        <article key={p.id} className={`m-x__item${has(id) ? " is-on" : ""}`}>
                          <div className="m-x__row">
                            <div>
                              <h3>{p.name}</h3>
                              <p>{p.scope}{p.operator_name ? ` · ${p.operator_name}` : ""}</p>
                            </div>
                            <div className="m-x__price">
                              <small>from</small> {money(tierFrom(p))}
                            </div>
                          </div>
                          {has(id) ? (
                            <div className="m-x__row m-x__row--end">
                              <span className="m-x__chosen">{items.find((x) => x.id === id)?.sub}</span>
                              <AddButton added onRemove={() => removeExtra(id)} />
                            </div>
                          ) : open === id ? (
                            <div className="m-x__form">
                              <label>
                                Date
                                <input type="date" value={f.date} min={ymd(new Date())} onChange={set("date")} />
                              </label>
                              <label>
                                People
                                <input type="number" min="1" max="20" value={f.pax} onChange={set("pax")} />
                              </label>
                              <label className="m-x__wide">
                                Pick-up time and place, and where you&apos;re going
                                <input value={f.line} onChange={set("line")} placeholder={`e.g. 3 pm from ${ctx.stand || "the bus station"} to the airport`} maxLength={120} />
                              </label>
                              <div className="m-x__formbar">
                                <button type="button" className="m-x__link" onClick={() => setOpen(null)}>
                                  Cancel
                                </button>
                                <AddButton
                                  busy={busy === id}
                                  label="Add transfer"
                                  onAdd={() => add(id, "pass", { pass_id: p.id, start: f.date, pax: Number(f.pax) || 1, line: f.line.trim() }, p.name, null, { type: "Airport transfer" })}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="m-x__row m-x__row--end">
                              <AddButton onAdd={() => setOpen(id)} label="Add transfer" />
                            </div>
                          )}
                          {error?.id === id && <p className="m-x__err">{error.text}</p>}
                        </article>
                      );
                    })}
                  </div>
                </Section>
              )}

              {loaded && showPass && (cityPasses.length > 0 || (routes || []).length > 0) && (
                <Section icon="pass" title={`Get around ${ctx.cityName}`} sub="Ride as often as you like while your pass is valid.">
                  <div className="m-x__list">
                    {cityPasses.map((p) => {
                      const id = `pass-${p.id}`;
                      const n = Number(dayCount[id] || 1);
                      const daily = p.period === "Daily";
                      return (
                        <article key={p.id} className={`m-x__item${has(id) ? " is-on" : ""}`}>
                          <div className="m-x__row">
                            <div>
                              <h3>{p.name}</h3>
                              <p>
                                {p.scope} · from {dayName(ctx.arrive)}
                              </p>
                            </div>
                            <div className="m-x__price">
                              {money(Number(p.price) * (daily ? n : 1))}
                              {daily && <small> {n === 1 ? "1 day" : `${n} days`}</small>}
                            </div>
                          </div>
                          <div className="m-x__row m-x__row--end">
                            {daily && !has(id) && (
                              <div className="m-x__step" role="group" aria-label="Days">
                                <button type="button" onClick={() => setDayCount({ ...dayCount, [id]: Math.max(1, n - 1) })} aria-label="Fewer days">
                                  <Icon name="minus" />
                                </button>
                                <span>{n} day{n > 1 ? "s" : ""}</span>
                                <button type="button" onClick={() => setDayCount({ ...dayCount, [id]: Math.min(14, n + 1) })} aria-label="More days">
                                  <Icon name="plus" />
                                </button>
                              </div>
                            )}
                            <AddButton
                              added={has(id)}
                              busy={busy === id}
                              onRemove={() => removeExtra(id)}
                              onAdd={() => add(id, "pass", { pass_id: p.id, start: ctx.arriveDay, ...(daily ? { end: plusDays(ctx.arriveDay, n - 1) } : {}) }, p.name, null, { type: "City pass" })}
                            />
                          </div>
                          {error?.id === id && <p className="m-x__err">{error.text}</p>}
                        </article>
                      );
                    })}

                    {(routes || []).length > 0 && (
                      <article className={`m-x__item${items.some((x) => x.id.startsWith("route-")) ? " is-on" : ""}`}>
                        <div className="m-x__row">
                          <div>
                            <h3>Kombi route pass</h3>
                            <p>Unlimited rides on your kombi route. Week and month passes ride free at weekends.</p>
                          </div>
                        </div>
                        {items
                          .filter((x) => x.id.startsWith("route-"))
                          .map((x) => (
                            <div key={x.id} className="m-x__row m-x__row--end">
                              <span className="m-x__chosen">{x.sub}</span>
                              <AddButton added onRemove={() => removeExtra(x.id)} />
                            </div>
                          ))}
                        <div className="m-x__form">
                          <label className="m-x__wide">
                            Your route
                            <select value={route.id} onChange={(e) => setRoute({ ...route, id: e.target.value })}>
                              <option value="">Choose a route</option>
                              {routes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.from} ⇄ {r.to}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="m-x__seg m-x__wide" role="radiogroup" aria-label="Pass length">
                            {["day", "week", "month"].map((k) => (
                              <button key={k} type="button" role="radio" aria-checked={route.period === k} className={route.period === k ? "is-on" : ""} onClick={() => setRoute({ ...route, period: k })}>
                                <b>{ROUTE_LABEL[k]}</b>
                                <small>{pickedRoute ? money(routePrice(pickedRoute.fare, k)) : k === "day" ? "1 day" : k === "week" ? "7 days" : "1 month"}</small>
                              </button>
                            ))}
                          </div>
                          <div className="m-x__formbar">
                            <span className="m-x__hint">Starts {dayName(ctx.arrive)}</span>
                            <AddButton
                              busy={!!busy && busy.startsWith("route-")}
                              label="Add pass"
                              onAdd={() => {
                                if (!pickedRoute) return setError({ id: "route", text: "Choose your route first." });
                                const id = `route-${pickedRoute.id}-${route.period}`;
                                add(id, "pass", { routes: [pickedRoute.id], period: route.period, start: ctx.arriveDay }, `${ROUTE_LABEL[route.period]} pass · ${pickedRoute.from} ⇄ ${pickedRoute.to}`, null, { type: "Kombi route pass" }, "route");
                              }}
                            />
                          </div>
                        </div>
                        {error?.id === "route" && <p className="m-x__err">{error.text}</p>}
                      </article>
                    )}
                  </div>
                </Section>
              )}

              {loaded && carList.length > 0 && (
                <Section icon="car" title={`Hire a car in ${ctx.cityName}`} sub={`From ${dayName(ctx.arrive)}, an hour after your bus arrives, until ${dayName(ctx.leave)} before your bus home. A refundable deposit is paid to the car company at pick-up.`}>
                  <div className="m-x__cars">
                    {carList.map((c) => {
                      const id = `car-${c.id}`;
                      const dep = Number(c.quote?.deposit || c.deposit || 0);
                      return (
                        <article key={c.id} className={`m-x__car${has(id) ? " is-on" : ""}`}>
                          <div className="m-x__carimg">{c.image ? <img src={c.image} alt={c.name} loading="lazy" /> : <Icon name="car" />}</div>
                          <div className="m-x__carbody">
                            <h3>{c.name}</h3>
                            <p>
                              {c.company} · {c.category} · {c.seats} seats
                            </p>
                            <div className="m-x__row">
                              <div className="m-x__price">
                                {money(c.quote?.total)} <small>{c.quote?.days || carDays} days</small>
                              </div>
                              <AddButton
                                added={has(id)}
                                busy={busy === id}
                                onRemove={() => removeExtra(id)}
                                onAdd={() =>
                                  add(id, "car", { car_id: c.id, pickup: ctx.city, dropoff: ctx.city, from: carPeriod.from, to: carPeriod.to, chauffeur: 0 }, c.name, `${c.company} · ${ctx.cityName} · ${c.quote?.days || carDays} days`, {
                                    type: "Car hire",
                                    company: c.company,
                                    city: ctx.cityName,
                                  })
                                }
                              />
                            </div>
                            {dep > 0 && <p className="m-x__dep">+ {money(dep)} refundable deposit, paid to the car company at pick-up</p>}
                            {error?.id === id && <p className="m-x__err">{error.text}</p>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </Section>
              )}
            </div>

            <aside className="m-x__side">
              <div className="m-x__sum">
                <h2>Your trip</h2>
                <div className="m-x__line">
                  <span>
                    <Icon name="bus" /> Bus ticket{ctx.pax > 1 ? ` · ${ctx.pax} seats` : ""}
                  </span>
                  <b>{money(ctx.busTotal)}</b>
                </div>
                {items.map((x) => (
                  <div key={x.id} className="m-x__line">
                    <span>
                      <Icon name={x.kind === "car" ? "car" : x.type === "Airport transfer" ? "plane" : "pass"} /> {x.title}
                      <button type="button" className="m-x__rm" onClick={() => removeExtra(x.id)} aria-label={`Remove ${x.title}`}>
                        Remove
                      </button>
                    </span>
                    <b>{money(x.amount)}</b>
                  </div>
                ))}
                <div className="m-x__line m-x__line--total">
                  <span>Total, one payment</span>
                  <b>{money(ctx.busTotal + total)}</b>
                </div>
                <Link className="m-btn m-x__cta" to="/checkout">
                  {items.length ? "Continue to details" : "Continue without extras"} <Icon name="arrow" />
                </Link>
              </div>
            </aside>
          </div>
        </div>

        <div className="m-x__bar" role="region" aria-label="Trip total">
          <div>
            <small>{items.length ? `Bus + ${items.length} extra${items.length > 1 ? "s" : ""}` : "Bus ticket"}</small>
            <b>{money(ctx.busTotal + total)}</b>
          </div>
          <Link className="m-btn" to="/checkout">
            {items.length ? "Continue" : "Skip"} <Icon name="arrow" />
          </Link>
        </div>
      </div>
    </Layout>
  );
};

export default Extras;
