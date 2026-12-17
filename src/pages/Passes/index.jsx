import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import DateRange from "../../components/Ui/DateRange";
import { addDays, fetchPasses, money, prettyDate, ymd } from "../../lib/mobility";

const Passes = () => {
  const { search } = useLocation();
  const history = useHistory();
  const q = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const [state, setState] = useState({ loading: true, data: [] });
  const [period, setPeriod] = useState(q.period || "");
  const [pick, setPick] = useState(null);
  const [start, setStart] = useState(ymd(addDays(new Date(), 1)));
  const [line, setLine] = useState("");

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

  return (
    <Layout title={city ? `${city} passes and transfers` : "Passes and transfers"}>
      <div className="m-fx">
        <div className="m-fx__bar">
          <Container>
            <div className="m-fx__route">
              <Icon name="pass" />
              <b>{city ? `${city} passes & transfers` : "Passes & transfers"}</b>
              <span>City bus passes and airport transfers</span>
              <button type="button" className="m-fx__edit" onClick={() => history.push("/#search")}>
                <Icon name="search" /> Change city
              </button>
            </div>
          </Container>
        </div>
        <Container>
          <div className="m-fx__tabs m-fx__tabs--inline" role="tablist">
            {[
              ["", "All"],
              ["Monthly", "Monthly"],
              ["Weekly", "Weekly"],
              ["Transfer", "Airport transfers"],
            ].map(([id, l]) => (
              <button key={l} type="button" role="tab" aria-selected={period === id} className={period === id ? "is-on" : ""} onClick={() => setPeriod(id)}>
                <b>{l}</b>
              </button>
            ))}
          </div>
          <div className="m-passes">
            {state.loading && [0, 1, 2].map((i) => <div key={i} className="m-tixw m-skel-card" style={{ height: 420, borderRadius: 20 }} />)}
            {!state.loading && !list.length && <p className="m-fx__count">No passes for this city yet.</p>}
            {list.map((p, i) => {
              const transfer = p.period === "Transfer";
              const best = p.scope === "All city routes" && p.period === "Monthly";
              const city = (p.city || "").split(",")[0];
              const unit = transfer ? "trip" : p.period === "Weekly" ? "week" : "month";
              if (transfer) {
                const [title, vehicle] = String(p.name).split(" · ");
                return (
                  <div className="m-tixw m-tixw--transfer" key={p.id} data-reveal style={{ "--i": i }}>
                    <article className="m-tix">
                      <div className="m-tix__top">
                        <div className="m-tix__row">
                          <span className="m-tix__brand">
                            <Icon name="plane" /> Airport transfer
                          </span>
                          <span className="m-tix__no">{vehicle}</span>
                        </div>
                        <div className="m-tix__city">{city}</div>
                        <div className="m-tix__row m-tix__row--end">
                          <div>
                            <small>{title.replace(/ · .*/, "")}</small>
                            <b>{p.rides}</b>
                          </div>
                          <div className="m-tix__price">
                            <small>from</small>
                            <b>{money(p.price)}</b>
                            <small>/ {unit}</small>
                          </div>
                        </div>
                      </div>
                      <div className="m-tix__body">
                        <ul>
                          <li>
                            <Icon name="check" /> Driver meets you at arrivals
                          </li>
                          <li>
                            <Icon name="check" /> Airport to hotel, or hotel to airport
                          </li>
                          <li>
                            <Icon name="check" /> Price per vehicle, not per person
                          </li>
                        </ul>
                        {p.description && <p className="m-pass__desc">{p.description}</p>}
                      </div>
                      <div className="m-tix__stub">
                        <span className="m-tix__code" aria-hidden="true" />
                        <button type="button" className="m-btn" onClick={() => setPick(p)} data-haptic="medium">
                          Book transfer
                        </button>
                      </div>
                    </article>
                  </div>
                );
              }
              return (
                <div className={`m-tixw ${best ? "is-best" : ""}`} key={p.id} data-reveal style={{ "--i": i }}>
                  <article className="m-tix">
                    <div className="m-tix__top">
                      <div className="m-tix__row">
                        <span className="m-tix__brand">
                          <Icon name="bus" /> Bus pass
                        </span>
                        {best ? <span className="m-tix__badge">Most popular</span> : <span className="m-tix__no">No. {String(p.id).padStart(4, "0")}</span>}
                      </div>
                      <div className="m-tix__city">{city}</div>
                      <div className="m-tix__row m-tix__row--end">
                        <div>
                          <small>{p.period} pass</small>
                          <b>{p.scope}</b>
                        </div>
                        <div className="m-tix__price">
                          <b>{money(p.price)}</b>
                          <small>/ {unit}</small>
                        </div>
                      </div>
                    </div>
                    <div className="m-tix__body">
                      <dl className="m-tix__meta">
                        <div>
                          <dt>Rides</dt>
                          <dd>{p.rides}</dd>
                        </div>
                        <div>
                          <dt>Valid</dt>
                          <dd>1 {unit}</dd>
                        </div>
                        <div>
                          <dt>Routes</dt>
                          <dd>{p.scope === "One line" ? "1 line" : "All"}</dd>
                        </div>
                      </dl>
                      <ul>
                        <li>
                          <Icon name="check" /> {p.scope === "One line" ? "Your chosen line or route" : `Every commuter route in ${city}`}
                        </li>
                        <li>
                          <Icon name="check" /> Digital pass on your phone
                        </li>
                      </ul>
                      {p.description && <p className="m-pass__desc">{p.description}</p>}
                    </div>
                    <div className="m-tix__stub">
                      <span className="m-tix__code" aria-hidden="true" />
                      <button type="button" className={`m-btn ${best ? "" : "m-btn--ghost"}`} onClick={() => setPick(p)} data-haptic="medium">
                        Get this pass
                      </button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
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
              ? [["Date", prettyDate(start)], ["Price from", money(pick.price)], ...(line ? [["Flight & stay", line]] : [])]
              : [["Starts", prettyDate(start)], ["Price", money(pick.price)], ...(line ? [["Line", line]] : [])]
            : []
        }
        estimate={pick?.price}
        details={pick ? { pass_id: pick.id, start, line } : {}}
        note={
          pick && (
            <span className="m-pass__opts">
              <div className="m-in">
                <DateRange mode="single" start={start} labels={[pick.period === "Transfer" ? "Transfer date" : "Start date"]} onChange={({ start: s }) => setStart(s)} className="m-dr--boxed" />
              </div>
              <label className="m-in">
                <span>{pick.period === "Transfer" ? "Flight number and time, and your hotel or address" : `Line or route ${pick.scope === "One line" ? "" : "(optional)"}`}</span>
                <input
                  value={line}
                  onChange={(e) => setLine(e.target.value)}
                  placeholder={pick.period === "Transfer" ? "e.g. FN 123 lands 14:30 · Kingdom Hotel" : "e.g. Town – Chitungwiza"}
                />
              </label>
            </span>
          )
        }
      />
    </Layout>
  );
};

export default Passes;
