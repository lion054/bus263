import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import { fetchCars, money, prettyDateTime } from "../../lib/mobility";

const CATEGORY_ART = { Economy: 210, Sedan: 225, SUV: 170, "SUV 4x4": 150, "Pickup 4x4": 30, Minibus: 190, "Tour bus": 200, Executive: 260, Luxury: 280, "Luxury 4x4": 280 };

/** What the customer agrees to before paying for a car. */
const carTerms = (c) => {
  const co = c.company || "the rental company";
  const self = !c.quote.chauffeur;
  return [
    `You pay ${money(c.quote.total)} now: the rental for ${c.quote.days} day${c.quote.days > 1 ? "s" : ""} plus our booking fee. The booking is confirmed the moment you pay.`,
    self && c.deposit > 0 ? `A refundable deposit of ${money(c.deposit)} is paid to ${co} at pick-up (cash, card or mobile money) and returned when the car comes back in the same condition.` : null,
    self
      ? "The main driver must be at least 23, hold a full driver's licence for at least 2 years, and bring it with a national ID or passport. Foreign licences need an international driving permit."
      : "Your chauffeur drives the whole hire. Fuel, tolls, parking and the chauffeur's meals and overnight stays on trips out of town are paid by you unless agreed otherwise.",
    self ? "The car comes with a full tank and goes back with a full tank, or the missing fuel is charged at pump price plus a refuelling fee." : null,
    "Each started 24 hours counts as a day. Bring the car back late and the extra time may be charged as an extra day.",
    self
      ? "Insurance covers the car in the country of hire. Damage caused by negligence, driving under the influence, off-road driving or unlisted drivers is not covered and is charged to the hirer. Taking the car across a border needs written approval."
      : null,
    c.one_way_fee > 0 ? `Dropping the car at a different location costs ${money(c.one_way_fee)}, included above.` : null,
    "Free cancellation up to 24 hours before pick-up, with a full refund of the rental. Within 24 hours, or if you don't show up, the first day is not refunded. The booking fee is not refundable.",
    `${co} hands over the car and is responsible for it during the hire. Bus263 takes your booking and payment and helps if anything goes wrong.`,
  ].filter(Boolean);
};

const Cars = () => {
  const { search } = useLocation();
  const history = useHistory();
  const q = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const [state, setState] = useState({ loading: true, data: [], meta: null, error: null });
  const [chauffeur, setChauffeur] = useState(q.chauffeur === "1");
  const [sort, setSort] = useState("price");
  const [pick, setPick] = useState(null);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fetchCars({ ...q, chauffeur: chauffeur ? 1 : 0 })
      .then((r) => alive && setState({ loading: false, data: r.data, meta: r.search, error: null }))
      .catch((e) => alive && setState({ loading: false, data: [], meta: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [q, chauffeur]);

  const toggleChauffeur = (v) => {
    setChauffeur(v);
    history.replace({ search: new URLSearchParams({ ...q, chauffeur: v ? 1 : 0 }).toString() });
  };

  const list = useMemo(() => {
    const l = [...state.data];
    if (sort === "price") l.sort((a, b) => a.quote.total - (a.quote.markup || 0) - (b.quote.total - (b.quote.markup || 0)));
    if (sort === "seats") l.sort((a, b) => b.seats - a.seats);
    return l;
  }, [state.data, sort]);

  const m = state.meta;
  const short = (n = "") => n.split(",")[0];
  const close = useCallback(() => setPick(null), []);
  // Bus + Car: the car chosen next to the bus results opens ready to book (?car=ID)
  useEffect(() => {
    if (!q.car || pick || !state.data?.length) return;
    const c = state.data.find((x) => String(x.id) === String(q.car) && x.available);
    if (c) setPick(c);
  }, [q.car, state.data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Layout title={m ? `Car hire in ${short(m.pickup_name)}` : "Car hire"}>
      <div className="m-fx" hidden={!!pick}>
        <div className="m-fx__bar">
          <Container>
            <div className="m-fx__route">
              <Icon name="car" />
              <b>{m ? short(m.pickup_name) : "Car hire"}</b>
              {m && m.dropoff !== m.pickup && (
                <>
                  <Icon name="arrow" />
                  <b>{short(m.dropoff_name)}</b>
                </>
              )}
              {m && (
                <span>
                  {prettyDateTime(m.from)} – {prettyDateTime(m.to)} · {m.days} day{m.days > 1 ? "s" : ""}
                </span>
              )}
              <button type="button" className="m-fx__edit" onClick={() => history.push("/#search")}>
                <Icon name="search" /> Change search
              </button>
            </div>
          </Container>
        </div>

        <Container>
          <div className="m-fx__layout">
            <aside className="m-fx__filters">
              <h3>Driver</h3>
              <label className="m-fx__check">
                <input type="radio" name="drv" checked={!chauffeur} onChange={() => toggleChauffeur(false)} /> Self-drive
              </label>
              <label className="m-fx__check">
                <input type="radio" name="drv" checked={chauffeur} onChange={() => toggleChauffeur(true)} /> With chauffeur
              </label>
              <h3>Sort by</h3>
              {[
                ["price", "Lowest price"],
                ["seats", "Most seats"],
              ].map(([id, l]) => (
                <label key={id} className="m-fx__check">
                  <input type="radio" name="sort" checked={sort === id} onChange={() => setSort(id)} /> {l}
                </label>
              ))}
              <p className="m-fx__hint">Prices include every started 24 hours. Fuel, tolls and border permits are extra. A refundable deposit applies to self-drive.</p>
            </aside>

            <div className="m-fx__results">
              {state.loading && [0, 1, 2].map((i) => <div key={i} className="m-car m-skel-card" />)}
              {!state.loading && state.error && <p className="m-fx__count">{state.error}</p>}
              {!state.loading && !state.error && !list.length && <p className="m-fx__count">No cars available at this location yet. Try another pick-up location.</p>}
              {!state.loading &&
                list.map((c, i) => (
                  <article className={`m-car${c.available === false ? " is-out" : ""}`} key={c.id} data-reveal style={{ "--i": i, "--hue": CATEGORY_ART[c.category] ?? 200 }}>
                    <div className="m-car__img">{c.image ? <img src={c.image} alt={c.name} loading="lazy" /> : <Icon name="car" />}</div>
                    <div className="m-car__body">
                      <span className="m-car__cat">{c.category}</span>
                      <h3>{c.name}</h3>
                      {c.company && (
                        <p className="m-car__co">
                          by <b>{c.company}</b>
                        </p>
                      )}
                      <ul className="m-car__specs">
                        <li>
                          <Icon name="user" /> {c.seats} seats
                        </li>
                        {c.bags > 0 && (
                          <li>
                            <Icon name="ticket" /> {c.bags} bags
                          </li>
                        )}
                        {c.transmission && (
                          <li>
                            <Icon name="seat" /> {c.transmission}
                          </li>
                        )}
                      </ul>
                      <div className="m-car__tags">
                        {c.quote.chauffeur && <span className="is-on">{c.quote.lines.some((l) => l.on_request) ? "Driver on request" : "Chauffeur included"}</span>}
                        {c.features.slice(0, 3).map((f) => (
                          <span key={f}>{f}</span>
                        ))}
                      </div>
                    </div>
                    <div className="m-car__price">
                      <small>{money(c.daily_rate + (c.quote.chauffeur ? c.chauffeur_daily_rate : 0))}/day</small>
                      <b>{money(c.quote.total - (c.quote.markup || 0))}</b>
                      <span>
                        total for {c.quote.days} day{c.quote.days > 1 ? "s" : ""}
                      </span>
                      {c.available === false ? (
                        <>
                          <span className="m-car__out">Unavailable</span>
                          <button type="button" className="m-btn" disabled>
                            Booked for these dates
                          </button>
                        </>
                      ) : (
                        <button type="button" className="m-btn" onClick={() => setPick(c)} data-haptic="medium">
                          {c.quote.lines.some((l) => l.on_request) ? "Request car" : "Book car"}
                        </button>
                      )}
                      {c.available !== false && c.units_left === 1 && <span className="m-car__last">Last one for these dates</span>}
                    </div>
                  </article>
                ))}
            </div>
          </div>
        </Container>
      </div>

      <RequestSheet
        open={!!pick}
        onClose={close}
        kind="car"
        title={pick ? pick.name : ""}
        subtitle={pick ? `${pick.category}${pick.company ? ` · by ${pick.company}` : ""}` : ""}
        image={pick?.image}
        facts={
          pick
            ? [
                ["user", `${pick.seats} seats`],
                ...(pick.bags > 0 ? [["ticket", `${pick.bags} bags`]] : []),
                ...(pick.transmission ? [["car", pick.transmission]] : []),
                ["calendar", `${pick.quote.days} day${pick.quote.days > 1 ? "s" : ""}`],
                [pick.quote.chauffeur ? "user" : "car", pick.quote.chauffeur ? "With chauffeur" : "Self-drive"],
              ]
            : []
        }
        features={pick?.features || []}
        terms={pick ? carTerms(pick) : []}
        lines={
          pick && m
            ? [
                ["Pick-up", `${short(m.pickup_name)} · ${prettyDateTime(m.from)}`],
                ["Drop-off", `${short(m.dropoff_name)} · ${prettyDateTime(m.to)}`],
                ...pick.quote.lines.map((l) => [l.label, l.on_request ? "On request" : money(l.amount)]),
              ]
            : []
        }
        estimate={pick?.quote.total}
        priceOnRequest={!!pick && pick.quote.lines.some((l) => l.on_request)}
        details={pick && m ? { car_id: pick.id, pickup: m.pickup, dropoff: m.dropoff, from: q.from, to: q.to, chauffeur: pick.quote.chauffeur } : {}}
      />
    </Layout>
  );
};

export default Cars;
