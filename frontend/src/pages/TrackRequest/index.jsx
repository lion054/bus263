import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import { mobilityConfig, money, payRequest, prettyDateTime, toWhatsApp, trackRequest, withPayFee } from "../../lib/mobility";

const when = (s) => (s ? prettyDateTime(s.replace(" ", "T")) : "");

/** Booked → (price ready) → paid & confirmed → done */
const steps = (r) => {
  const quoted = r.kind === "flight" || r.quote != null || r.status === "new" || r.status === "quoted";
  const list = [{ k: "booked", label: quoted ? "Request received" : "Booked" }];
  if (quoted) list.push({ k: "priced", label: "Price ready" });
  list.push({ k: "paid", label: "Paid & confirmed" }, { k: "done", label: "Completed" });
  const at = r.status === "completed" ? list.length - 1 : r.payment_status === "paid" ? list.length - 2 : r.status === "quoted" ? 1 : 0;
  return { list, at };
};

const TrackRequest = () => {
  const params = new URLSearchParams(useLocation().search);
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem("bus:customer") || "{}");
    } catch (e) {
      return {};
    }
  })();
  const back = params.get("status"); // set by the payment page on return: success | failed
  const [ref, setRef] = useState(params.get("ref") || params.get("booking_id") || "");
  const [phone, setPhone] = useState(saved.phone || "");
  const [res, setRes] = useState(null);
  const [feePct, setFeePct] = useState(0);
  useEffect(() => {
    mobilityConfig()
      .then((c) => setFeePct(Number(c?.pay_fee_pct) || 0))
      .catch(() => {});
  }, []);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(
    async (r = ref, p = phone) => {
      setBusy(true);
      setErr("");
      try {
        setRes((await trackRequest(r, p)).data);
      } catch (x) {
        setRes(null);
        setErr(x.message);
      } finally {
        setBusy(false);
      }
    },
    [ref, phone],
  );

  // back from payment, or opened from a WhatsApp/email link on this device: show it straight away
  useEffect(() => {
    if (ref && phone) load(ref, phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the payment webhook can land a few seconds after the customer returns
  useEffect(() => {
    if (back !== "success" || !res || res.payment_status === "paid") return;
    const t = setTimeout(() => load(), 3000);
    return () => clearTimeout(t);
  }, [back, res, load]);

  const pay = async () => {
    setPaying(true);
    try {
      const r = await payRequest(res.ref, phone);
      window.location.assign(r.pay_url);
    } catch (x) {
      setErr(x.message);
      setPaying(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    load();
  };
  const s = res ? steps(res) : null;
  const paid = res && ["paid", "refund_due", "refunded"].includes(res.payment_status);
  const partnerWa = res?.partner ? toWhatsApp(res.partner.phone) : null;

  return (
    <Layout title="Your booking">
      <section className="m-section">
        <Container>
          <div className="m-track">
            <p className="m-kicker">Cars · Trains · Passes · Flights</p>
            <h1 className="m-h2" style={{ marginTop: 10 }}>
              Your booking
            </h1>

            {back === "success" && (!res || res.payment_status !== "paid") && !err && (
              <div className="m-track__banner is-wait">
                <span className="m-sheet__spin" aria-hidden="true" /> Confirming your payment…
              </div>
            )}
            {back === "failed" && res?.payment_status !== "paid" && (
              <div className="m-track__banner is-bad">
                <Icon name="card" /> {params.get("message") || "The payment did not go through."} You have not been charged. You can try again below.
              </div>
            )}

            <form className="m-track__form" onSubmit={submit}>
              <label className="m-in">
                <span>Reference</span>
                <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="CAR-7F3K9Q" required />
              </label>
              <label className="m-in">
                <span>Phone used on the booking</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" required />
              </label>
              <button className="m-btn m-btn--lg" disabled={busy}>
                <Icon name="search" /> {busy ? "Checking…" : "Find booking"}
              </button>
            </form>
            {err && <p className="m-sheet__err">{err}</p>}

            {res && (
              <div className="m-track__card" data-reveal>
                <div className="m-track__head">
                  <div>
                    <small>{res.kind} booking</small>
                    <b>{res.ref}</b>
                  </div>
                  <div className="m-track__amt">
                    <small>{paid ? "Paid" : res.status === "new" ? "Estimate" : "To pay"}</small>
                    <b>{res.status === "new" && !res.estimate ? "—" : money(paid ? res.paid_amount : res.due)}</b>
                  </div>
                </div>
                <p>{res.summary}</p>

                {res.status === "cancelled" ? (
                  <div className="m-track__banner is-bad">
                    This booking was cancelled
                    {res.cancel_reason ? `: ${res.cancel_reason}` : ""}.{" "}
                    {res.payment_status === "refund_due" ? "Your payment is being refunded in full." : res.payment_status === "refunded" ? "Your payment has been refunded." : "You were not charged."}
                  </div>
                ) : (
                  <ol className="m-steps">
                    {s.list.map((x, i) => (
                      <li key={x.k} className={i <= s.at ? "is-done" : ""}>
                        <i>{i <= s.at ? <Icon name="check" /> : i + 1}</i>
                        <span>{x.label}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {res.payable && (
                  <div className="m-track__pay">
                    <div>
                      <b>Pay {money(withPayFee(res.due, feePct))} to confirm</b>
                      <small>
                        EcoCash, OneMoney, InnBucks, Omari, Visa or Mastercard{feePct > 0 ? ` · includes ${feePct}% payment fee` : ""}
                        {res.hold_until ? ` · held until ${when(res.hold_until).split(", ").pop()}` : ""}
                      </small>
                    </div>
                    <button type="button" className="m-btn m-btn--lg" onClick={pay} disabled={paying}>
                      <Icon name="lock" /> {paying ? "Opening…" : `Pay ${money(withPayFee(res.due, feePct))}`}
                    </button>
                  </div>
                )}
                {res.status === "new" && <p className="m-sheet__muted">We're preparing your price. You'll get a payment link by WhatsApp and email.</p>}
                {res.status === "pending" && !res.payable && res.payment_status === "unpaid" && (
                  <p className="m-sheet__muted">The time to pay has run out and the booking was released. Please book again.</p>
                )}

                {paid && res.status !== "cancelled" && (
                  <div className="m-track__ok">
                    <Icon name="shield" />
                    <div>
                      <b>Confirmed. You're all set.</b>
                      {res.partner ? (
                        <span>
                          {res.kind === "car" ? "Your car is with" : "Your driver is"} <b>{res.partner.name}</b>
                          {res.partner.contact ? ` (${res.partner.contact})` : ""}
                          {res.partner.vehicle ? ` · ${res.partner.vehicle}` : ""}. They will contact you before {res.kind === "car" ? "pick-up" : "the first trip"}.
                        </span>
                      ) : (
                        <span>We'll be in touch before the day with anything you need.</span>
                      )}
                      {res.kind === "car" && res.deposit > 0 && <span>Bring the {money(res.deposit)} refundable deposit: you pay it to the car company at pick-up, not to Bus263.</span>}
                      {res.pickup && <span>Pick-up: {res.pickup}</span>}
                    </div>
                    {res.partner && (
                      <div className="m-track__contact">
                        <a className="m-btn m-btn--ghost" href={`tel:${res.partner.phone}`}>
                          <Icon name="phone" /> Call
                        </a>
                        {partnerWa && (
                          <a
                            className="m-btn m-btn--wa"
                            href={`https://wa.me/${partnerWa}?text=${encodeURIComponent(`Hi, this is about my Bus263 booking ${res.ref}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            WhatsApp
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <small className="m-track__time">
                  Booked {when(res.created_at)}
                  {res.paid_at ? ` · paid ${when(res.paid_at)}` : ""}
                </small>
              </div>
            )}
          </div>
        </Container>
      </section>
    </Layout>
  );
};

export default TrackRequest;
