import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import { fetchCars, money, prettyDateTime } from "../../lib/mobility";

const CATEGORY_ART = { Economy: 210, Sedan: 225, SUV: 170, "SUV 4x4": 150, "Pickup 4x4": 30, Minibus: 190, "Tour bus": 200, Executive: 260, Luxury: 280, "Luxury 4x4": 280 };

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
    if (sort === "price") l.sort((a, b) => a.quote.total - b.quote.total);
    if (sort === "seats") l.sort((a, b) => b.seats - a.seats);
    return l;
  }, [state.data, sort]);

  const m = state.meta;
  const short = (n = "") => n.split(",")[0];
  const close = useCallback(() => setPick(null), []);

  return (
    <Layout title={m ? `Car hire in ${short(m.pickup_name)}` : "Car hire"}>
      <div className="m-fx">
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
                  <article className="m-car" key={c.id} data-reveal style={{ "--i": i, "--hue": CATEGORY_ART[c.category] ?? 200 }}>
                    <div className="m-car__img">{c.image ? <img src={c.image} alt={c.name} loading="lazy" /> : <Icon name="car" />}</div>
                    <div className="m-car__body">
                      <span className="m-car__cat">{c.category}</span>
                      <h3>{c.name}</h3>
                      {c.company && <p className="m-car__co">by <b>{c.company}</b></p>}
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
                      <b>{money(c.quote.total)}</b>
                      <span>total for {c.quote.days} day{c.quote.days > 1 ? "s" : ""}</span>
                      <button type="button" className="m-btn" onClick={() => setPick(c)} data-haptic="medium">
                        Request car
                      </button>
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
        title={pick ? `${pick.name}${pick.company ? ` · ${pick.company}` : ""}` : ""}
        lines={
          pick && m
            ? [
                ["Pick-up", `${short(m.pickup_name)} · ${prettyDateTime(m.from)}`],
                ["Drop-off", `${short(m.dropoff_name)} · ${prettyDateTime(m.to)}`],
                ...pick.quote.lines.map((l) => [l.label, l.on_request ? "On request" : money(l.amount)]),
                ...(pick.deposit && !pick.quote.chauffeur ? [["Refundable deposit", money(pick.deposit)]] : []),
              ]
            : []
        }
        estimate={pick?.quote.total}
        details={pick && m ? { car_id: pick.id, pickup: m.pickup, dropoff: m.dropoff, from: q.from, to: q.to, chauffeur: pick.quote.chauffeur } : {}}
      />
    </Layout>
  );
};

export default Cars;
