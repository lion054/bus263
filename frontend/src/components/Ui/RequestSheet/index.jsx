import { useEffect, useRef, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import Container from "../../../bootstrap/Container";
import { haptic } from "../../../lib/haptics";
import { createRequest, mobilityConfig, money, withPayFee } from "../../../lib/mobility";
import Icon from "../Icon";

const SAVED = "bus:customer";
const HASH = "#checkout";
const METHODS = ["EcoCash", "OneMoney", "InnBucks", "Omari", "Visa", "Mastercard"];
const KIND = { car: "car", pass: "pass", train: "train ticket", flight: "flight" };

/**
 * Checkout for a car, train or pass, shown as its own page (#checkout) in place of the results,
 * so the browser's back button returns to the list as it was.
 * Firm prices are paid straight away online (Finivex, else LinkWa); the payment confirms the booking and
 * the customer lands on /confirmation. Anything we must price first is sent as a request.
 * The server re-prices everything.
 */
const RequestSheet = ({ open, onClose, kind, title, subtitle, lines = [], estimate, details, note, image, facts = [], features = [], about, terms = [], priceOnRequest = false }) => {
  const history = useHistory();
  const location = useLocation();
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED) || "{}");
    } catch (e) {
      return {};
    }
  })();
  const [form, setForm] = useState({ name: saved.name || "", phone: saved.phone || "", email: saved.email || "", website: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const [agree, setAgree] = useState(false);
  const [cfg, setCfg] = useState(null);
  const first = useRef(null);

  useEffect(() => {
    mobilityConfig()
      .then(setCfg)
      .catch(() => {});
  }, []);

  // a reload on #checkout has lost the choice: show the plain results
  useEffect(() => {
    if (!open && location.hash === HASH) history.replace({ pathname: location.pathname, search: location.search });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setLeaving(null);
    setAgree(false);
    if (window.location.hash !== HASH) history.push({ pathname: location.pathname, search: location.search, hash: HASH });
    window.scrollTo({ top: 0 });
    const stop = history.listen((loc) => loc.hash !== HASH && onClose());
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const payNow = !!cfg?.pay_online && kind !== "flight" && estimate > 0 && !priceOnRequest;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const holdMin = cfg?.hold_minutes || 30;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (terms.length && !agree) {
      setErrors({ agree: "Please read and accept the terms to continue" });
      document.getElementById("m-bk-terms")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const res = await createRequest({ kind, ...form, details, callback_url: window.location.origin });
      localStorage.setItem(SAVED, JSON.stringify({ name: form.name, phone: form.phone, email: form.email }));
      haptic("success");
      if (res.pay_url) {
        setLeaving(res);
        window.location.assign(res.pay_url);
      } else {
        history.replace(`/confirmation?ref=${encodeURIComponent(res.ref)}${res.pay_error ? `&status=failed&message=${encodeURIComponent(res.pay_error)}` : ""}`);
      }
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
      setBusy(false);
    }
  };

  const steps = ["Choose", "Review", "Your details", payNow ? "Pay" : "Price confirmed"];
  const label = KIND[kind] || "booking";

  return (
    <section className="m-bk" aria-label="Checkout">
      <Container>
        <div className="m-bk__top">
          <button type="button" className="m-bk__back" onClick={() => history.goBack()} disabled={!!leaving}>
            <Icon name="arrow" /> Back to results
          </button>
          <ol className="m-bk__steps" aria-label="Booking steps">
            {steps.map((s, i) => (
              <li key={s} className={i === 0 ? "is-done" : i === 1 ? "is-on" : ""}>
                <span>{i === 0 ? <Icon name="check" /> : i + 1}</span>
                <em>{s}</em>
              </li>
            ))}
          </ol>
        </div>

        <div className="m-bk__grid">
          <div className="m-bk__main">
            <article className="m-bk__card m-bk__hero">
              {image && (
                <div className="m-bk__img">
                  <img src={image} alt={title} />
                </div>
              )}
              <div className="m-bk__pad">
                <p className="m-kicker">Your {label}</p>
                <h1 className="m-bk__title">{title}</h1>
                {subtitle && <p className="m-bk__sub">{subtitle}</p>}
                {facts.length > 0 && (
                  <ul className="m-bk__facts">
                    {facts.map(([icon, text]) => (
                      <li key={text}>
                        <Icon name={icon} /> {text}
                      </li>
                    ))}
                  </ul>
                )}
                {about && <p className="m-bk__about">{about}</p>}
                {features.length > 0 && (
                  <ul className="m-bk__feat">
                    {features.map((f) => (
                      <li key={f}>
                        <Icon name="check" /> {f}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>

            {terms.length > 0 && (
              <article className="m-bk__card m-bk__pad" id="m-bk-terms">
                <h2 className="m-bk__h2">Terms of this booking</h2>
                <ol className="m-bk__terms">
                  {terms.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
                <p className="m-sheet__fine" style={{ textAlign: "left" }}>
                  Also see our{" "}
                  <a href="/terms-and-condition" target="_blank" rel="noopener noreferrer">
                    terms and conditions
                  </a>{" "}
                  and{" "}
                  <a href="/refund-policy" target="_blank" rel="noopener noreferrer">
                    refund policy
                  </a>
                  .
                </p>
              </article>
            )}

            <form className="m-bk__card m-bk__pad m-bk__form" onSubmit={submit} noValidate>
              {leaving ? (
                <div className="m-sheet__done">
                  <span className="m-sheet__spin" aria-hidden="true" />
                  <h3>Taking you to secure payment…</h3>
                  <p className="m-sheet__muted">
                    Booking <b>{leaving.ref}</b> · {money(leaving.estimate)}
                    <br />
                    It's held for you for {holdMin} minutes while you pay.
                  </p>
                </div>
              ) : (
                <>
                  <h2 className="m-bk__h2">Your details</h2>
                  <p className="m-sheet__muted">Your booking comes to this WhatsApp number{payNow ? ", and the receipt to your email" : ""}.</p>
                  <div className="m-sheet__fields">
                    <label className={`m-in m-in--wide ${errors.name ? "is-bad" : ""}`}>
                      <span>Full name</span>
                      <input ref={first} value={form.name} onChange={set("name")} autoComplete="name" required />
                      {errors.name && <small>{errors.name}</small>}
                    </label>
                    <label className={`m-in ${errors.phone ? "is-bad" : ""}`}>
                      <span>Phone (WhatsApp)</span>
                      <input value={form.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="+263 77 123 4567" required />
                      {errors.phone && <small>{errors.phone}</small>}
                    </label>
                    <label className={`m-in ${errors.email ? "is-bad" : ""}`}>
                      <span>Email {payNow ? "(for your receipt)" : "(optional)"}</span>
                      <input value={form.email} onChange={set("email")} autoComplete="email" inputMode="email" type="email" />
                      {errors.email && <small>{errors.email}</small>}
                    </label>
                    <input className="m-hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} aria-hidden="true" />
                  </div>
                  {terms.length > 0 && (
                    <label className={`m-bk__agree ${errors.agree ? "is-bad" : ""}`}>
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                      <span>I've read and accept the terms of this booking.</span>
                    </label>
                  )}
                  {errors.agree && <p className="m-sheet__err">{errors.agree}</p>}
                  {errors._ && <p className="m-sheet__err">{errors._}</p>}
                  <div className="m-bk__paybar">
                    {estimate > 0 && (
                      <div className="m-bk__paytotal">
                        <small>{payNow ? (Number(cfg?.pay_fee_pct) > 0 ? `Total incl. ${cfg.pay_fee_pct}% payment fee` : "Total") : "Estimate"}</small>
                        <b>{money(payNow ? withPayFee(estimate, cfg?.pay_fee_pct) : estimate)}</b>
                      </div>
                    )}
                    <button className="m-btn m-btn--block m-btn--lg" disabled={busy} data-haptic="medium">
                      {payNow && <Icon name="lock" />} {busy ? (payNow ? "Reserving…" : "Sending…") : payNow ? `Pay ${money(withPayFee(estimate, cfg?.pay_fee_pct))}` : "Send booking request"}
                    </button>
                  </div>
                  {payNow ? (
                    <div className="m-sheet__secure">
                      <div className="m-sheet__methods">
                        {METHODS.map((m) => (
                          <span key={m}>{m}</span>
                        ))}
                      </div>
                      <p className="m-sheet__fine">Secure checkout. Your booking is confirmed the moment you pay.</p>
                    </div>
                  ) : (
                    <p className="m-sheet__fine">No payment now. We confirm availability and the price, then send you a secure link to pay, usually within an hour.</p>
                  )}
                </>
              )}
            </form>
          </div>

          <aside className="m-bk__card m-bk__sum">
            <div className="m-bk__pad">
              <h2 className="m-bk__h2">Price details</h2>
              {note && <div className="m-bk__note">{typeof note === "string" ? <p className="m-sheet__muted">{note}</p> : note}</div>}
              {lines.length > 0 && (
                <dl className="m-sheet__lines">
                  {lines.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                  {estimate > 0 && (
                    <div className="m-sheet__total">
                      <dt>{payNow ? "Total to pay" : "Estimated total"}</dt>
                      <dd>{money(estimate)}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          </aside>
        </div>
      </Container>
    </section>
  );
};

export default RequestSheet;
