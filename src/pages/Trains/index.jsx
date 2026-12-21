import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import { addDays, duration, fetchTrains, money, prettyDate, WEEKDAYS, ymd } from "../../lib/mobility";

const Trains = () => {
  const { search } = useLocation();
  const history = useHistory();
  const q = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const pax = Math.max(1, Math.min(9, Number(q.pax) || 1));
  const [state, setState] = useState({ loading: true, data: [], runsOn: [], error: null });
  const [pick, setPick] = useState(null); // { train, cls }

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fetchTrains({ from: q.from, to: q.to, date: q.date })
      .then((r) => alive && setState({ loading: false, data: r.data, runsOn: r.runs_on || [], error: null }))
      .catch((e) => alive && setState({ loading: false, data: [], runsOn: [], error: e.message }));
    return () => {
      alive = false;
    };
  }, [q]);

  const shiftDay = (n) => {
    const d = addDays(new Date(`${q.date}T12:00:00`), n);
    if (d < new Date(new Date().toDateString())) return;
    history.replace({ search: new URLSearchParams({ ...q, date: ymd(d) }).toString() });
  };

  const close = useCallback(() => setPick(null), []);
  const first = state.data[0];
  const short = (n = "") => n.split(",")[0];

  return (
    <Layout title={first ? `Trains ${short(first.from)} to ${short(first.to)}` : "Train tickets"}>
      <div className="m-fx" hidden={!!pick}>
        <div className="m-fx__bar">
          <Container>
            <div className="m-fx__route">
              <Icon name="train" />
              <b>{first ? short(first.from) : "Trains"}</b>
              {first && (
                <>
                  <Icon name="arrow" />
                  <b>{short(first.to)}</b>
                </>
              )}
              <span>
                {q.date && prettyDate(q.date, { weekday: "long", day: "numeric", month: "long" })} · {pax} passenger{pax > 1 ? "s" : ""}
              </span>
              <button type="button" className="m-fx__edit" onClick={() => history.push("/#search")}>
                <Icon name="search" /> Change search
              </button>
            </div>
          </Container>
        </div>
        <Container>
          <div className="m-daynav">
            <button type="button" onClick={() => shiftDay(-1)} aria-label="Previous day">
              <Icon name="arrowLeft" /> <span className="m-daynav__txt">Previous day</span>
            </button>
            <b>{q.date && prettyDate(q.date)}</b>
            <button type="button" onClick={() => shiftDay(1)} aria-label="Next day">
              <span className="m-daynav__txt">Next day</span> <Icon name="arrow" />
            </button>
          </div>

          <div className="m-trains">
            {state.loading && [0, 1].map((i) => <div key={i} className="m-train m-skel-card" />)}
            {!state.loading && !state.data.length && (
              <div className="m-empty">
                <Icon name="train" />
                <h3>No train on this day</h3>
                <p>
                  {state.runsOn.length
                    ? `This route runs on ${state.runsOn
                        .sort()
                        .map((d) => WEEKDAYS[d - 1])
                        .join(", ")}.`
                    : "We don't have a train on this route yet. Try the bus instead."}
                </p>
                {state.runsOn.length > 0 && (
                  <button type="button" className="m-btn" onClick={() => shiftDay(1)}>
                    Try the next day
                  </button>
                )}
              </div>
            )}
            {state.data.map((t, i) => (
              <article className="m-train" key={t.id} data-reveal style={{ "--i": i }}>
                <header>
                  <span className="m-fx__logo">
                    <Icon name="train" />
                  </span>
                  <div>
                    <b>{t.service_name}</b>
                    <small>{t.operator}</small>
                  </div>
                </header>
                <div className="m-train__times">
                  <div>
                    <b>{t.departs}</b>
                    <span>{short(t.from)}</span>
                  </div>
                  <div className="m-fx__line">
                    <span className="m-fx__dur">{duration(t.duration_minutes)}</span>
                    <div className="m-fx__track" />
                    <span className="m-fx__stops m-fx__stops--muted">{t.arrive_day_offset ? "Overnight" : "Direct"}</span>
                  </div>
                  <div>
                    <b>
                      {t.arrives}
                      {t.arrive_day_offset > 0 && <sup>+{t.arrive_day_offset}</sup>}
                    </b>
                    <span>{short(t.to)}</span>
                  </div>
                </div>
                <div className="m-train__classes">
                  {Object.entries(t.fares).map(([cls, fare]) => (
                    <button key={cls} type="button" className="m-class" onClick={() => setPick({ train: t, cls })} data-haptic="medium">
                      <span>{cls}</span>
                      <b>{money(fare)}</b>
                      <small>{pax > 1 ? `${money(fare * pax)} for ${pax}` : "per person"}</small>
                    </button>
                  ))}
                </div>
                {t.notes && <p className="m-train__note">{t.notes}</p>}
              </article>
            ))}
          </div>
        </Container>
      </div>

      <RequestSheet
        open={!!pick}
        onClose={close}
        kind="train"
        title={pick ? `${pick.train.service_name}` : ""}
        subtitle={pick ? `${pick.train.from || ""}${pick.train.to ? ` → ${pick.train.to}` : ""}` : ""}
        facts={
          pick
            ? [
                ["calendar", prettyDate(q.date)],
                ["clock", `Departs ${pick.train.departs}`],
                ["seat", pick.cls],
                ["user", `${pax} passenger${pax > 1 ? "s" : ""}`],
              ]
            : []
        }
        terms={
          !pick
            ? []
            : [
                `Seats are confirmed with ${pick?.train.operator || "the train operator"}. We send your ticket on WhatsApp once confirmed.`,
                "Be at the station at least 30 minutes before departure with the ID of each passenger.",
                "Trains can run late or be cancelled by the operator. If the train is cancelled you get a full refund.",
                "Cancel up to 24 hours before departure for a full refund of the fare. The booking fee is not refundable.",
              ]
        }
        lines={
          pick
            ? [
                ["Date", `${prettyDate(q.date)} · departs ${pick.train.departs}`],
                ["Class", pick.cls],
                ["Passengers", `${pax} × ${money(pick.train.fares[pick.cls])}`],
              ]
            : []
        }
        estimate={pick ? pick.train.fares[pick.cls] * pax : 0}
        details={pick ? { train_id: pick.train.id, date: q.date, class: pick.cls, passengers: pax } : {}}
      />
    </Layout>
  );
};

export default Trains;
