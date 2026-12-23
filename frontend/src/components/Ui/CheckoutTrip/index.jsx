import moment from "moment";
import { OperatorBrand } from "../../../lib/operators";
import StopList from "../BusNames/StopList";
import { hhmm, minutesOf } from "../BusFilters";

const dur = (h) => {
  const m = Math.round(Number(h || 0) * 60);
  return m ? `${Math.floor(m / 60)}h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}m` : ""}` : "";
};
const clean = (t) => (/^\s*\d{1,2}:\d{2}\s*([AP]M)?\s*$/i.test(String(t || "")) ? hhmm(minutesOf(String(t).trim())) : String(t || ""));

const Leg = ({ info, label }) => {
  const s = info?.summary;
  if (!s) return null;
  const first = s.stops?.[0]?.name, last = s.stops?.[s.stops.length - 1]?.name;
  return (
    <article className="m-trip">
      <header className="m-trip__top">
        <OperatorBrand company={s.company} showName={false} />
        <div className="m-trip__meta">
          {label && <span className="m-trip__tag">{label}</span>}
          <b>{s.company}</b>
          <span>{s.date ? moment(s.date).format("ddd D MMM YYYY") : ""}</span>
        </div>
      </header>

      <div className="m-trip__times">
        <div><b>{clean(s.start)}</b><span>{first}</span></div>
        <div className="m-trip__line"><small>{dur(s.hours)}</small><i /></div>
        <div className="m-trip__end"><b>{clean(s.end)}</b><span>{last}</span></div>
      </div>

      {s.stops?.length > 2 && (
        <details className="m-trip__stops">
          <summary>{s.stops.length - 2} stop{s.stops.length - 2 > 1 ? "s" : ""} on the way</summary>
          <StopList stops={s.stops} />
        </details>
      )}

      <dl className="m-trip__facts">
        <div><dt>Boarding</dt><dd>{s.boarding?.name || "—"}{s.boarding?.time && <small>{clean(s.boarding.time)}</small>}</dd></div>
        <div><dt>Drop-off</dt><dd>{s.dropping?.name || "—"}{s.dropping?.time && <small>{clean(s.dropping.time)}</small>}</dd></div>
        <div><dt>{s.seats?.length > 1 ? "Seats" : "Seat"}</dt><dd>{s.seats?.join(", ") || "—"}</dd></div>
      </dl>
    </article>
  );
};

/* The trip being paid for, with every stop. Return trips show both legs. */
const CheckoutTrip = () => {
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const outbound = read("journeyInfo"), single = read("bookingInfo");
  const round = outbound?.isRoundTrip;
  return (
    <section className="m-co__card m-co__trip" aria-label="Your trip">
      {round ? (
        <>
          <Leg info={outbound} label={outbound?.connection ? "Bus 1" : "Outbound"} />
          {outbound?.connection && (
            <p className="m-trip__change">Change buses in {String(single?.summary?.stops?.[0]?.name || "").split(",")[0]} · allow time to get to the next station</p>
          )}
          <Leg info={single} label={outbound?.connection ? "Bus 2" : "Return"} />
        </>
      ) : (
        <Leg info={single} />
      )}
    </section>
  );
};

export default CheckoutTrip;
