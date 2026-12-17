import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import DateRange from "../../components/Ui/DateRange";
import { addDays, fetchPasses, money, prettyDate, ymd } from "../../lib/mobility";

const tierPrice = (p, pax) => {
  const t = (p?.tiers || []).find((x) => pax >= x.min && (x.max == null || pax <= x.max));
  if (!t) return Number(p?.price || 0);
  return t.per === "person" ? pax * t.price : t.price;
};
const tierLabel = (t) => `${t.max == null ? `${t.min}+` : t.min === t.max ? t.min : `${t.min}–${t.max}`} ${t.max === 1 ? "person" : "people"}`;

const Passes = () => {
  const { search } = useLocation();
  const history = useHistory();
  const q = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const [state, setState] = useState({ loading: true, data: [] });
  const [period, setPeriod] = useState(q.period || "");
  const [pick, setPick] = useState(null);
  const [start, setStart] = useState(ymd(addDays(new Date(), 1)));
  const [line, setLine] = useState("");
  const [pax, setPax] = useState(2);
  const [endDay, setEndDay] = useState(ymd(addDays(new Date(), 3)));
  const dayCount = Math.max(1, Math.round((new Date(`${endDay}T12:00`) - new Date(`${start}T12:00`)) / 86400000) + 1);

  useEffect(() => {
    let alive = true;
    fetchPasses({ city: q.city })
      .then((r) => alive && setState({ loading: false, data: r.data }))
      .catch(() => alive && setState({ loading: false, data: [] }));
    return () => {
      alive = false;
    };
  }, [q.city]);

  const list = state.data.filter((p) => !period || p.period === period).sort((a, b) => (a.period === b.period ? a.price - b.price : 0));
  const city = state.data[0]?.city?.split(",")[0];
  const close = useCallback(() => setPick(null), []);

  const transfers = list.filter((p) => p.period === "Transfer");
  const passes = list.filter((p) => p.period !== "Transfer");
  const [paxBy, setPaxBy] = [pax, setPax];
  const FILTERS = [
    ["", "All"],
    ["Transfer", "Transfers"],
    ["Daily", "Day passes"],
    ["Monthly", "Monthly passes"],
    ["Weekly", "Weekly passes"],
  ];
  const has = (id) => !id || state.data.some((p) => p.period === id);
  const open = (p) => {
    setLine("");
    setPick(p);
  };

  return (
    <Layout title={city ? `${city} passes and transfers` : "Passes and transfers"}>
      <div className="m-pt">
        <header className="m-pt__hero">
          <Container>
            <div className="m-pt__heroIn">
              <div>
                <p className="m-pt__kicker">Passes &amp; transfers</p>
                <h1>{city || "Your city"}</h1>
                <p className="m-pt__lead">Transfers to and from the airport, bus station or your hotel, and city bus passes. We confirm by phone before you pay.</p>
              </div>
              <button type="button" className="m-pt__change" onClick={() => history.push("/?tab=pass#search")}>
                <Icon name="search" /> Change city
              </button>
            </div>
            <nav className="m-pt__filters" aria-label="Filter">
              {FILTERS.filter(([id]) => has(id)).map(([id, l]) => (
                <button key={l} type="button" aria-pressed={period === id} className={period === id ? "is-on" : ""} onClick={() => setPeriod(id)}>
                  {l}
                </button>
              ))}
            </nav>
          </Container>
        </header>

        <Container>
          {state.loading && (
            <div className="m-pt__grid">
              {[0, 1, 2].map((i) => <div key={i} className="m-skel-card" style={{ height: 300, borderRadius: 20 }} />)}
            </div>
          )}
          {!state.loading && !list.length && <p className="m-pt__empty">Nothing here yet for {city || "this city"}. Try another city.</p>}

          {transfers.length > 0 && (
            <section className="m-pt__sec">
              <div className="m-pt__secHead">
                <h2>Transfers</h2>
                <p>A driver collects you from the airport, bus station or your hotel and takes you where you're going. Prices are for the whole group.</p>
              </div>
              <div className="m-pt__list">
                {transfers.map((p) => {
                  const [title, vehicle] = String(p.name).split(" · ");
                  const [from, to] = title.split(" ↔ ");
                  const tiered = p.tiers?.length > 0;
                  const airport = p.scope === "Airport";
                  const icon = airport ? "plane" : p.scope === "Bus station" ? "bus" : "car";
                  const n = paxBy;
                  return (
                    <article className="m-tr" key={p.id}>
                      <div className="m-tr__route">
                        <span className="m-tr__icon"><Icon name={icon} /></span>
                        <div>
                          <h3>
                            {from} <span aria-hidden="true">⇄</span> {to}
                          </h3>
                          <p>{vehicle ? `${vehicle[0].toUpperCase()}${vehicle.slice(1)} · ${p.rides}` : "Car, van or minibus to suit your group"}</p>
                          <ul className="m-tr__perks">
                            <li><Icon name="check" /> {airport ? "Meet & greet at arrivals" : "Pick-up at your bus stop or hotel"}</li>
                            <li><Icon name="check" /> Either direction</li>
                            <li><Icon name="check" /> Luggage included</li>
                          </ul>
                        </div>
                      </div>

                      {tiered ? (
                        <div className="m-tr__tiers">
                          {p.tiers.map((t) => {
                            const on = n >= t.min && (t.max == null || n <= t.max);
                            return (
                              <div key={t.min} className={`m-tr__tier${on ? " is-on" : ""}`}>
                                <span>{tierLabel(t)}</span>
                                <b>{money(t.price)}</b>
                                <small>{t.per === "person" ? "per person" : "per trip"}</small>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="m-tr__tiers m-tr__tiers--flat">
                          <div className="m-tr__tier is-on">
                            <span>{p.rides}</span>
                            <b>{money(p.price)}</b>
                            <small>per trip · estimate</small>
                          </div>
                        </div>
                      )}

                      <div className="m-tr__buy">
                        {tiered && (
                          <div className="m-tr__pax">
                            <span>People</span>
                            <div className="m-tr__step">
                              <button type="button" aria-label="Fewer people" onClick={() => setPaxBy(Math.max(1, n - 1))}>−</button>
                              <b>{n}</b>
                              <button type="button" aria-label="More people" onClick={() => setPaxBy(Math.min(60, n + 1))}>+</button>
                            </div>
                          </div>
                        )}
                        <div className="m-tr__total">
                          <small>{tiered ? "Total" : "From"}</small>
                          <b>{money(tiered ? tierPrice(p, n) : p.price)}</b>
                        </div>
                        <button type="button" className="m-tr__btn" onClick={() => open(p)} data-haptic="medium">
                          Book transfer
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {passes.length > 0 && (
            <section className="m-pt__sec">
              <div className="m-pt__secHead">
                <h2>City bus passes</h2>
                <p>Ride commuter buses as often as you like. Your pass lives on your phone.</p>
              </div>
              <div className="m-pt__grid">
                {passes.map((p) => {
                  const best = p.scope === "All city routes" && p.period === "Monthly";
                  const unit = p.period === "Weekly" ? "week" : p.period === "Daily" ? "day" : "month";
                  return (
                    <article className={`m-pc${best ? " is-best" : ""}`} key={p.id}>
                      {best && <span className="m-pc__badge">Most popular</span>}
                      <p className="m-pc__period">{p.period === "Daily" ? "Day" : p.period} pass</p>
                      <h3>{p.scope}</h3>
                      <div className="m-pc__price">
                        <b>{money(p.price)}</b>
                        <span>/ {unit}</span>
                      </div>
                      <ul className="m-pc__list">
                        <li><Icon name="check" /> {p.period === "Daily" ? `${p.rides} rides each day you choose` : `${p.rides} rides for 1 ${unit}`}</li>
                        <li><Icon name="check" /> {p.period === "Daily" ? `Town, the Falls and the lodges` : p.scope === "One line" ? "One line or route you choose" : `Every commuter route in ${city}`}</li>
                        <li><Icon name="check" /> Digital pass on your phone</li>
                      </ul>
                      {p.description && <p className="m-pc__desc">{p.description}</p>}
                      <button type="button" className={`m-pc__btn${best ? " is-primary" : ""}`} onClick={() => open(p)} data-haptic="medium">
                        Get this pass
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </Container>
      </div>

      <RequestSheet
        open={!!pick}
        onClose={close}
        kind="pass"
        title={pick?.name || ""}
        lines={
          pick
            ? pick.period === "Transfer"
              ? [
                  ["Date", prettyDate(start)],
                  ["People", String(pick.tiers?.length ? pax : pick.rides)],
                  [pick.tiers?.length ? "Price" : "Price from", money(pick.tiers?.length ? tierPrice(pick, pax) : pick.price)],
                  ...(line ? [[pick.scope === "Airport" ? "Flight & stay" : "Pick-up & drop-off", line]] : []),
                ]
              : pick.period === "Daily"
              ? [
                  ["Days", `${prettyDate(start)} – ${prettyDate(endDay)} · ${dayCount} day${dayCount > 1 ? "s" : ""}`],
                  ["Price per day", money(pick.price)],
                  ...(line ? [["Line", line]] : []),
                ]
              : [["Starts", prettyDate(start)], ["Price", money(pick.price)], ...(line ? [["Line", line]] : [])]
            : []
        }
        estimate={pick ? (pick.period === "Transfer" && pick.tiers?.length ? tierPrice(pick, pax) : pick.period === "Daily" ? dayCount * pick.price : pick.price) : 0}
        details={pick ? { pass_id: pick.id, start, line, ...(pick.period === "Transfer" ? { pax } : {}), ...(pick.period === "Daily" ? { end: endDay } : {}) } : {}}
        note={
          pick && (
            <div className="m-pass__opts">
              {pick.period === "Daily" ? (
                <div className="m-in m-in--wide">
                  <span>Days you need the pass</span>
                  <DateRange
                    mode="range"
                    start={start}
                    end={endDay}
                    labels={["First day", "Last day"]}
                    onChange={({ start: s, end: e }) => {
                      setStart(s);
                      setEndDay(e || s);
                    }}
                    className="m-dr--boxed"
                  />
                </div>
              ) : (
                <div className="m-in">
                  <span>{pick.period === "Transfer" ? "Date" : "Start date"}</span>
                  <DateRange mode="single" start={start} labels={[pick.period === "Transfer" ? "Date" : "Start date"]} onChange={({ start: s }) => setStart(s)} className="m-dr--boxed m-dr--bare" />
                </div>
              )}
              {pick.period === "Transfer" && pick.tiers?.length > 0 && (
                <div className="m-in">
                  <span>People</span>
                  <div className="m-stepper m-stepper--boxed">
                    <button type="button" aria-label="Fewer people" onClick={() => setPax(Math.max(1, pax - 1))}>
                      <Icon name="minus" />
                    </button>
                    <b>
                      {pax} {pax === 1 ? "person" : "people"}
                    </b>
                    <button type="button" aria-label="More people" onClick={() => setPax(Math.min(60, pax + 1))}>
                      <Icon name="plus" />
                    </button>
                  </div>
                </div>
              )}
              <label className="m-in m-in--wide">
                <span>
                  {pick.period === "Transfer"
                    ? pick.scope === "Airport"
                      ? "Flight number and time, and your hotel or address"
                      : "Pick-up time and place, and where you're going"
                    : `Line or route ${pick.scope === "One line" ? "" : "(optional)"}`}
                </span>
                <input
                  value={line}
                  onChange={(e) => setLine(e.target.value)}
                  placeholder={
                    pick.period === "Transfer"
                      ? pick.scope === "Airport"
                        ? "e.g. FN 123 lands 14:30 · Kingdom Hotel"
                        : "e.g. 06:00 from Rainbow Hotel to the bus terminus"
                      : "e.g. Town – Chitungwiza"
                  }
                />
              </label>
            </div>
          )
        }
      />
    </Layout>
  );
};

export default Passes;
