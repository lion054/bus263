import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import TripExtras, { atTime } from "../../components/Ui/TripExtras";
import { trackEvent } from "../../lib/analytics";
import { money, payRequest, prettyDate, prettyDateTime, toWhatsApp, trackRequest } from "../../lib/mobility";

const API = process.env.REACT_APP_API_MODULE_DOMAIN;
const when = (s) => (s ? prettyDateTime(String(s).replace(" ", "T")) : "");
const KIND = { car: "car hire", pass: "pass", train: "train ticket", flight: "flight", bus: "bus ticket" };
const savedPhone = () => {
  try {
    return JSON.parse(localStorage.getItem("bus:customer") || "{}").phone || "";
  } catch (e) {
    return "";
  }
};

/** Bus tickets (TB…) come from the ticket API; cars, passes and trains from mobility requests. */
async function loadBus(id) {
  const res = await fetch(`${API}/tickets/bookingid/${encodeURIComponent(id)}`);
  const json = await res.json().catch(() => ({}));
  if (json.status !== "success" || !json.data?.length) throw new Error("We couldn't find that booking");
  const t = json.data;
  const fee = t.reduce((s, x) => s + Number(x.booking_fee || 0), 0);
  const total = t.reduce((s, x) => s + Number(x.grand_total || 0), 0);
  const paidAmt = t.reduce((s, x) => s + Number(x.paidamount || 0), 0);
  const paid = t.every((x) => x.payment_status === "paid");
  const lines = [];
  // two tickets on one booking: a round trip comes back to where it started; a connection carries on (Bus 1, Bus 2)
  const place = (x, k) => String((k === "from" ? x.travelerPick || x.from : x.travelerDrop || x.to) || "").trim().toLowerCase();
  const isConnection = t.length > 1 && place(t[t.length - 1], "to") !== place(t[0], "from");
  t.forEach((x, i) => {
    const leg = t.length > 1 ? (isConnection ? `Bus ${i + 1}` : i === 0 ? "Outbound" : "Return") : "Trip";
    lines.push([leg, `${x.travelerPick || x.from} → ${x.travelerDrop || x.to}`]);
    lines.push([t.length > 1 ? `${leg} date` : "Departs", `${prettyDate(x.journeydata)}${x.trip_start_time ? ` · ${String(x.trip_start_time).slice(0, 5)}` : ""}`]);
    lines.push([t.length > 1 ? `${leg} seats` : "Seats", String(x.seatnumber || "").replace(/,/g, ", ")]);
    if (isConnection && x.company_name) lines.push([`${leg} company`, x.company_name]);
  });
  if (!isConnection && t[0].company_name) lines.push(["Bus company", t[0].company_name]);
  if (t[0].fullName) lines.push(["Passenger", t[0].fullName]);
  if (fee > 0) {
    lines.push(["Fare", money(total - fee)]);
    lines.push(["Booking fee", money(fee)]);
  }
  // round trip (there and back, not a connection): the stay in between, for car hire or a city pass
  const when2 = (x, k) => (x?.[k] ? new Date(x[k]) : null);
  const stay =
    t.length === 2 && !isConnection
      ? {
          destId: t[0].drop_location_id,
          destName: t[0].travelerDrop || t[0].to,
          arriveAt: when2(t[0], "arrives_at") || atTime(t[0].journeydata, "12:00 PM"),
          leaveAt: when2(t[1], "departs_at") || atTime(t[1].journeydata, t[1].trip_start_time),
        }
      : null;
  return { kind: "bus", ref: id, paid, payable: !paid, total: paid ? paidAmt || total : total, lines, phone: t[0].mobile, stay };
}

async function loadTrip(ref, phone) {
  const r = (await trackRequest(ref, phone)).data;
  const paid = r.payment_status === "paid";
  const lines = [[KIND[r.kind] ? KIND[r.kind][0].toUpperCase() + KIND[r.kind].slice(1) : "Booking", r.summary]];
  if (r.company) lines.push(["With", r.company]);
  if (r.pickup) lines.push(["Pick-up", r.pickup]);
  if (r.kind === "car" && r.deposit > 0) lines.push(["Deposit at pick-up", `${money(r.deposit)} refundable, paid to the car company (not Bus263)`]);
  return { ...r, paid, total: paid ? r.paid_amount : r.due || r.quote || r.estimate, lines };
}

const Confirmation = () => {
  const p = new URLSearchParams(useLocation().search);
  const id = (p.get("ref") || p.get("booking_id") || "").trim().toUpperCase();
  const back = p.get("status"); // from the payment page: success | failed
  const message = p.get("message");
  const isBus = /^TB/.test(id);
  const carBooked = (() => {
    try {
      const c = JSON.parse(localStorage.getItem("tripExtrasBooked") || "null");
      return c && c.bus && String(id || "").startsWith(c.bus) && c.held?.length ? c : null;
    } catch (e) {
      return null;
    }
  })();
  const { contactInfoData } = useSelector((s) => s.busLists);
  const sales = toWhatsApp(contactInfoData?.contact);

  const [phone, setPhone] = useState(savedPhone());
  const [b, setB] = useState(null);
  const [err, setErr] = useState("");
  const [needPhone, setNeedPhone] = useState(false);
  const [tries, setTries] = useState(0);
  const [paying, setPaying] = useState(false);

  const load = useCallback(
    async (ph = phone) => {
      setErr("");
      try {
        if (!id) throw new Error("No booking reference");
        if (!isBus && !ph) {
          setNeedPhone(true);
          return;
        }
        setB(isBus ? await loadBus(id) : await loadTrip(id, ph));
        setNeedPhone(false);
      } catch (x) {
        if (!isBus && x.message?.toLowerCase().includes("phone")) setNeedPhone(true);
        else setErr(x.message || "Something went wrong");
      }
    },
    [id, isBus, phone],
  );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // the payment webhook can land a few seconds after the customer is back
  useEffect(() => {
    if (back !== "success" || !b || b.paid || tries >= 12) return;
    const t = setTimeout(() => {
      setTries((n) => n + 1);
      load();
    }, 2500);
    return () => clearTimeout(t);
  }, [back, b, tries, load]);

  // GA4 purchase: once per booking, when the customer lands back from paying
  useEffect(() => {
    if (back !== "success" || !b?.paid) return;
    const k = `ga:purchase:${b.ref || id}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch (e) {}
    trackEvent("purchase", { transaction_id: b.ref || id, value: Number(b.total) || 0, currency: "USD", items: [{ item_id: b.kind || "bus", item_name: b.kind === "bus" ? "Bus ticket" : b.summary || b.kind, item_category: b.kind || "bus" }] });
  }, [back, b, id]);

  const pay = async () => {
    if (isBus) return;
    setPaying(true);
    try {
      const r = await payRequest(id, phone);
      window.location.assign(r.pay_url);
    } catch (x) {
      setErr(x.message);
      setPaying(false);
    }
  };

  const confirming = back === "success" && b && !b.paid && tries < 12;
  const failed = !!b && !b.paid && back === "failed";
  const request = !!b && !isBus && !b.paid && (b.status === "new" || b.status === "quoted");
  const expired = !!b && !isBus && !b.paid && b.status === "pending" && !b.payable;
  const cancelled = !!b && !isBus && (b.status === "cancelled" || b.status === "expired");
  const state = !b ? "" : b.paid ? "paid" : failed || cancelled || expired ? "fail" : "wait";

  const head = () => {
    if (!b) return null;
    if (b.paid)
      return [
        "check",
        "You're booked!",
        isBus
          ? "Your ticket is paid and confirmed. We've sent it to your WhatsApp. Show it when you board."
          : "Payment received and your booking is confirmed. We've sent the details to your WhatsApp.",
      ];
    if (confirming) return ["clock", "Confirming your payment…", "This takes a few seconds. Please don't close this page."];
    if (failed) return ["plus", "Payment didn't go through", `${message || "The payment was not completed"}. Nothing was charged. You can try again.`];
    if (cancelled) return ["plus", "This booking was cancelled", b.cancel_reason || "Please book again."];
    if (expired) return ["plus", "The time to pay ran out", "The booking was released. Please book again."];
    if (request)
      return [
        "check",
        "Request received",
        b.status === "quoted"
          ? "Your price is ready. Pay below to confirm."
          : "We're confirming availability and the price. You'll get a secure payment link by WhatsApp, usually within an hour (06:00–22:00).",
      ];
    return ["clock", "Almost done: pay to confirm", "Your booking is held for a short time. It's confirmed the moment you pay."];
  };
  const h = head();

  const next = b?.paid
    ? isBus
      ? ["Your ticket is on WhatsApp, and by email if you gave one", "Be at the boarding point 30 minutes before departure", "Bring the ID you booked with"]
      : b.kind === "car"
        ? [
            "The rental company contacts you before pick-up",
            b.deposit > 0 ? `Bring your driver's licence and the ${money(b.deposit)} refundable deposit, paid to the car company at pick-up` : "Bring your driver's licence and ID",
            "Free cancellation up to 24 hours before pick-up",
          ]
        : ["Your booking details are on WhatsApp", "The operator contacts you before your first trip", "Questions? We're on WhatsApp 06:00–22:00"]
    : null;

  return (
    <Layout title={b?.paid ? "Booking confirmed" : "Your booking"}>
      <section className="m-ok">
        <Container>
          <div className="m-ok__card">
            {!b && !err && !needPhone && (
              <div className="m-ok__head is-wait">
                <span className="m-sheet__spin" aria-hidden="true" />
                <h1>Loading your booking…</h1>
              </div>
            )}

            {needPhone && (
              <div className="m-ok__head">
                <span className="m-ok__icon">
                  <Icon name="lock" />
                </span>
                <h1>Booking {id}</h1>
                <p>Enter the phone number you booked with to see it.</p>
                <form
                  className="m-ok__phone"
                  onSubmit={(e) => {
                    e.preventDefault();
                    load(phone);
                  }}
                >
                  <label className="m-in">
                    <span>Phone (WhatsApp)</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="+263 77 123 4567" />
                  </label>
                  <button className="m-btn">Show</button>
                </form>
              </div>
            )}

            {err && !b && (
              <div className="m-ok__head is-fail">
                <span className="m-ok__icon">
                  <Icon name="plus" />
                </span>
                <h1>We couldn't open this booking</h1>
                <p>{err}</p>
                <div className="m-ok__actions" style={{ marginTop: 18 }}>
                  <Link className="m-btn m-btn--ghost" to={`/track-request${id ? `?ref=${id}` : ""}`}>
                    Find my booking
                  </Link>
                </div>
              </div>
            )}

            {b && h && (
              <>
                <div className={`m-ok__head is-${state}`}>
                  <span className="m-ok__icon">{confirming ? <span className="m-sheet__spin" style={{ width: 34, height: 34, borderWidth: 3 }} /> : <Icon name={h[0]} />}</span>
                  <h1>{h[1]}</h1>
                  <p>{h[2]}</p>
                  <div className="m-ok__ref">
                    <small>Booking reference</small>
                    <b>{b.ref}</b>
                  </div>
                </div>
                <div className="m-ok__body">
                  <dl className="m-sheet__lines">
                    {b.lines.map(([k, v], i) => (
                      <div key={k + i}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                    {b.total > 0 && (
                      <div className="m-sheet__total">
                        <dt>{b.paid ? "Paid" : "To pay"}</dt>
                        <dd>{money(b.total)}</dd>
                      </div>
                    )}
                  </dl>

                  {next && (
                    <ul className="m-ok__next">
                      {next.map((n) => (
                        <li key={n}>
                          <Icon name="check" /> {n}
                        </li>
                      ))}
                    </ul>
                  )}
                  {isBus && carBooked && (
                    <div className="m-exs" style={{ margin: "0 0 16px" }}>
                      <div className="m-exs__head">
                        <span>Booked with this trip</span>
                      </div>
                      {carBooked.held.map((x) => (
                        <div key={x.ref} className="m-exs__line">
                          <span>
                            <b>{x.summary}</b>
                            <small>
                              Ref {x.ref} · paid in the same payment · on your e-ticket
                            </small>
                          </span>
                          <b>{money(x.amount)}</b>
                        </div>
                      ))}
                    </div>
                  )}
                  {b.stay && !(isBus && carBooked) && <TripExtras {...b.stay} title={`Staying in ${String(b.stay.destName || "").split(",")[0]}? Add a car or a city pass`} />}
                  {b.paid && b.paid_at && (
                    <p className="m-sheet__fine" style={{ marginTop: -8, marginBottom: 16 }}>
                      Paid {when(b.paid_at)}
                    </p>
                  )}

                  <div className="m-ok__actions">
                    {!b.paid && !confirming && !isBus && b.payable && (
                      <button type="button" className="m-btn m-btn--lg m-btn--block" onClick={pay} disabled={paying}>
                        <Icon name="lock" /> {paying ? "Opening payment…" : `${failed ? "Try again: pay" : "Pay"} ${money(b.due || b.total)}`}
                      </button>
                    )}
                    {isBus && (
                      <Link className={`m-btn m-btn--lg m-btn--block ${b.paid ? "" : "m-btn--ghost"}`} to={`/ticket-tracking?booking_id=${b.ref}`}>
                        <Icon name="ticket" /> {b.paid ? "View and print ticket" : "Open ticket to pay"}
                      </Link>
                    )}
                    {b.paid && !isBus && (
                      <button type="button" className="m-btn m-btn--ghost" onClick={() => window.print()}>
                        Print or save as PDF
                      </button>
                    )}
                    {!isBus && (
                      <Link className="m-btn m-btn--ghost" to={`/track-request?ref=${b.ref}`}>
                        Track this booking
                      </Link>
                    )}
                    {sales && (
                      <a className="m-btn m-btn--wa" href={`https://wa.me/${sales}?text=${encodeURIComponent(`Hi Bus263, about my booking ${b.ref}`)}`} target="_blank" rel="noopener noreferrer">
                        <WhatsAppGlyph /> Questions? WhatsApp us
                      </a>
                    )}
                    <Link className="m-btn m-btn--ghost" to="/">
                      Book another trip
                    </Link>
                  </div>
                  {err && (
                    <p className="m-sheet__err" style={{ marginTop: 12 }}>
                      {err}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </Container>
      </section>
    </Layout>
  );
};

export default Confirmation;
