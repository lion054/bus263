import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import { biz, daysText, hm, usd } from "../../lib/business";
import { ymd } from "./ui";
import "./business.css";

const book = (r, date) => {
  ["journeyInfo", "bookingInfo", "returnFirstJourneyInfo", "regular", "return", "discount", "connectionBooking"].forEach((k) => localStorage.removeItem(k));
  localStorage.setItem("searchInfo", JSON.stringify({ pickLocation: String(r.from_id), dropLocation: String(r.to_id), journeydate: date, returnDate: "" }));
  window.location.assign("/booking");
};

export default function OperatorPage() {
  const { slug } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [date, setDate] = useState(ymd(new Date()));
  useEffect(() => {
    biz
      .page(slug)
      .then(setD)
      .catch((e) => setErr(e.message));
  }, [slug]);
  const c = d?.company;
  const style = c && c.plan.branding && c.color ? { "--accent": c.color, "--accent-hover": c.color } : undefined;
  const wa = c?.phone ? c.phone.replace(/\D/g, "").replace(/^0/, "263") : "";
  return (
    <Layout title={c ? `${c.name} · Bus tickets & timetable` : "Bus operator"} description={c ? `${c.name} routes, departure times and fares. Book seats online on Bus263.` : ""}>
      <div className="b-land b-op" style={style}>
        {err && (
          <Container>
            <div className="b-empty">
              <h1>Operator not found</h1>
              <p>{err}</p>
              <Link className="m-btn" to="/">
                Search buses
              </Link>
            </div>
          </Container>
        )}
        {!d && !err && (
          <Container>
            <div className="b-skel" style={{ height: 420, marginTop: 40 }} />
          </Container>
        )}
        {c && (
          <>
            <section className="b-op__hero">
              <Container>
                <div className="b-op__head">
                  {c.logo ? <img className="b-op__logo" src={c.logo} alt={`${c.name} logo`} /> : <span className="b-op__logo b-side__mono">{c.name.slice(0, 1)}</span>}
                  <div>
                    <span className="b-kicker">Verified operator on Bus263</span>
                    <h1>{c.name}</h1>
                    <p>
                      {d.routes.length} route{d.routes.length === 1 ? "" : "s"} · {d.routes.reduce((n, r) => n + r.times.length, 0)} departures a week or more
                    </p>
                  </div>
                  <div className="b-op__contact">
                    {c.phone && (
                      <a className="m-btn m-btn--ghost" href={`tel:${c.phone}`}>
                        <Icon name="phone" /> Call
                      </a>
                    )}
                    {wa && (
                      <a className="m-btn m-btn--ghost" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                        <WhatsAppGlyph width="16" height="16" /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>
                {c.about && <p className="b-op__about">{c.about}</p>}
              </Container>
            </section>
            <Container>
              <div className="b-op__bar">
                <h2>Routes & timetable</h2>
                <label className="b-op__date">
                  <Icon name="calendar" />
                  <input type="date" min={ymd(new Date())} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Travel date" />
                </label>
              </div>
              <div className="b-op__routes">
                {d.routes.map((r) => {
                  const dow = ((new Date(date + "T00:00").getDay() + 6) % 7) + 1;
                  const today = r.times.filter((t) => t.days.includes(dow));
                  return (
                    <article key={r.name + r.stops.length} className="b-op__route">
                      <div className="b-op__line">
                        {r.stops.map((s, i) => (
                          <span key={s.name} className={i === 0 || i === r.stops.length - 1 ? "is-end" : ""}>
                            <i />
                            <b>{s.name}</b>
                            {i > 0 && <em>{hm(s.offset_min)}</em>}
                          </span>
                        ))}
                      </div>
                      <div className="b-op__times">
                        {r.times.map((t) => (
                          <span key={t.time + t.days.join()} className={`b-tag${t.days.includes(dow) ? "" : " is-off"}`}>
                            <b>{t.time}</b> {daysText(t.days)}
                          </span>
                        ))}
                      </div>
                      <div className="b-op__buy">
                        <span>
                          from <b>{usd(r.from_fare)}</b>
                          <em>
                            {r.name} {usd(r.fare)}
                          </em>
                        </span>
                        <button className="m-btn" disabled={!today.length} onClick={() => book(r, date)}>
                          {today.length ? "Choose seats" : "Not running this day"}
                          {today.length > 0 && <Icon name="arrow" className="m-arrow" />}
                        </button>
                      </div>
                    </article>
                  );
                })}
                {!d.routes.length && <p className="b-muted">No departures on sale right now.</p>}
              </div>
              <div className="b-op__trust">
                <span>
                  <Icon name="shield" /> Pay securely by EcoCash, InnBucks or card
                </span>
                <span>
                  <Icon name="ticket" /> Ticket on WhatsApp and email
                </span>
                <span>
                  <Icon name="seat" /> Pick your own seat
                </span>
              </div>
            </Container>
          </>
        )}
      </div>
    </Layout>
  );
}
