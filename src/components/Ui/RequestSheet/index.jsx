import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { haptic } from "../../../lib/haptics";
import { createRequest, money, toWhatsApp } from "../../../lib/mobility";
import Icon, { WhatsAppGlyph } from "../Icon";

const SAVED = "bus:customer";

/**
 * Bottom sheet (mobile) / dialog (desktop) that turns a chosen car, train or pass into a booking request.
 * The server re-prices it; the customer gets a reference to track it.
 */
const RequestSheet = ({ open, onClose, kind, title, lines = [], estimate, details, note }) => {
  const { contactInfoData } = useSelector((s) => s.busLists);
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
  const [done, setDone] = useState(null);
  const first = useRef(null);

  useEffect(() => {
    if (!open) return;
    setDone(null);
    setErrors({});
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("m-noscroll");
    setTimeout(() => first.current?.focus(), 250);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("m-noscroll");
    };
  }, [open, onClose]);

  if (!open) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      const res = await createRequest({ kind, ...form, details });
      localStorage.setItem(SAVED, JSON.stringify({ name: form.name, phone: form.phone, email: form.email }));
      haptic("success");
      setDone(res);
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
    } finally {
      setBusy(false);
    }
  };

  const sales = toWhatsApp(contactInfoData?.contact);
  const waText = done ? `Hi Bus, I've just sent request ${done.ref}: ${done.summary}` : "";

  return (
    <div className="m-sheet" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="m-sheet__panel">
        <button type="button" className="m-sheet__close" onClick={onClose} aria-label="Close">
          <Icon name="plus" />
        </button>

        {done ? (
          <div className="m-sheet__done">
            <span className="m-sheet__tick">
              <Icon name="check" />
            </span>
            <h3>Request sent</h3>
            <p>Your reference</p>
            <b className="m-sheet__ref">{done.ref}</b>
            <p className="m-sheet__muted">
              {done.summary}
              {done.estimate > 0 && (
                <>
                  <br />
                  Estimated total <b>{money(done.estimate)}</b>
                </>
              )}
            </p>
            <p className="m-sheet__muted">Our team confirms availability and the final price with you, usually within an hour (06:00–22:00).</p>
            <div className="m-sheet__actions">
              {sales && (
                <a className="m-btn m-btn--wa" href={`https://wa.me/${sales}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">
                  <WhatsAppGlyph /> Message us on WhatsApp
                </a>
              )}
              <Link className="m-btn m-btn--ghost" to={`/track-request?ref=${done.ref}`} onClick={onClose}>
                Track this request
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="m-kicker">Request to book</p>
            <h3 className="m-sheet__title">{title}</h3>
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
                    <dt>Estimated total</dt>
                    <dd>{money(estimate)}</dd>
                  </div>
                )}
              </dl>
            )}
            {note && <div className="m-sheet__muted">{note}</div>}

            <div className="m-sheet__fields">
              <label className={`m-in ${errors.name ? "is-bad" : ""}`}>
                <span>Full name</span>
                <input ref={first} value={form.name} onChange={set("name")} autoComplete="name" required />
                {errors.name && <small>{errors.name}</small>}
              </label>
              <label className={`m-in ${errors.phone ? "is-bad" : ""}`}>
                <span>Phone (WhatsApp)</span>
                <input value={form.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="+263 77 123 4567" required />
                {errors.phone && <small>{errors.phone}</small>}
              </label>
              <label className={`m-in m-in--wide ${errors.email ? "is-bad" : ""}`}>
                <span>Email (optional)</span>
                <input value={form.email} onChange={set("email")} autoComplete="email" inputMode="email" type="email" />
                {errors.email && <small>{errors.email}</small>}
              </label>
              <input className="m-hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} aria-hidden="true" />
            </div>
            {errors._ && <p className="m-sheet__err">{errors._}</p>}
            <button className="m-btn m-btn--block m-btn--lg" disabled={busy} data-haptic="medium">
              {busy ? "Sending…" : "Send request"}
            </button>
            <p className="m-sheet__fine">No payment now. We confirm availability and the final price with you first.</p>
          </form>
        )}
      </div>
    </div>
  );
};

export default RequestSheet;
