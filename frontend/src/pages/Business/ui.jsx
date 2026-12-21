import { useEffect } from "react";
import Icon from "../../components/Ui/Icon";
import Portal from "../../components/Ui/Portal";

export const Field = ({ label, error, hint, children, wide, className = "" }) => (
  <label className={`b-field${wide ? " b-field--wide" : ""}${error ? " is-bad" : ""} ${className}`}>
    {label && <span>{label}</span>}
    {children}
    {error ? <small>{error}</small> : hint ? <em>{hint}</em> : null}
  </label>
);

/** Right-hand drawer on desktop, bottom sheet on phones. */
export const Drawer = ({ open, onClose, title, sub, children, foot, wide }) => {
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = o;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <Portal>
      <div className="b-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="b-drawer__scrim" onClick={onClose} />
        <div className={`b-drawer__panel${wide ? " is-wide" : ""}`}>
          <header className="b-drawer__head">
            <div>
              <h2>{title}</h2>
              {sub && <p>{sub}</p>}
            </div>
            <button className="b-iconbtn" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </header>
          <div className="b-drawer__body">{children}</div>
          {foot && <footer className="b-drawer__foot">{foot}</footer>}
        </div>
      </div>
    </Portal>
  );
};

export const Empty = ({ icon = "bus", title, children, action }) => (
  <div className="b-emptycard">
    <span className="b-ico b-ico--lg">
      <Icon name={icon} />
    </span>
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
);

export const Stat = ({ label, value, sub, tone }) => (
  <div className={`b-stat${tone ? ` is-${tone}` : ""}`}>
    <span>{label}</span>
    <b>{value}</b>
    {sub && <em>{sub}</em>}
  </div>
);

export const Load = ({ sold, seats }) => {
  const pct = seats ? Math.min(100, Math.round((sold / seats) * 100)) : 0;
  return (
    <div className={`b-load${pct >= 90 ? " is-full" : pct >= 60 ? " is-good" : ""}`} title={`${pct}% full`}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
};

export const Toggle = ({ on, onChange, label }) => (
  <button type="button" role="switch" aria-checked={on} className={`b-toggle${on ? " is-on" : ""}`} onClick={() => onChange(!on)}>
    <i />
    {label && <span>{label}</span>}
  </button>
);

export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const nextDays = (n = 7) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

export const pastDays = (n = 7) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d;
  });

/** Today and the days before it (for cash-ups and reports). */
export const PastStrip = ({ value, onChange, days = 7 }) => (
  <div className="b-datestrip" role="tablist" aria-label="Day">
    {pastDays(days).map((d, i) => {
      const k = ymd(d);
      return (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? "is-on" : ""} onClick={() => onChange(k)}>
          <span>{i === 0 ? "Today" : i === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
          <b>{d.getDate()}</b>
          <em>{d.toLocaleDateString("en-GB", { month: "short" })}</em>
        </button>
      );
    })}
    <label className="b-datestrip__pick">
      <Icon name="calendar" />
      <input type="date" max={ymd(new Date())} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Pick another day" />
    </label>
  </div>
);

export const DateStrip = ({ value, onChange, days = 7 }) => (
  <div className="b-datestrip" role="tablist" aria-label="Travel date">
    {nextDays(days).map((d, i) => {
      const k = ymd(d);
      return (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? "is-on" : ""} onClick={() => onChange(k)}>
          <span>{i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
          <b>{d.getDate()}</b>
          <em>{d.toLocaleDateString("en-GB", { month: "short" })}</em>
        </button>
      );
    })}
    <label className="b-datestrip__pick">
      <Icon name="calendar" />
      <input type="date" min={ymd(new Date())} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Pick another date" />
    </label>
  </div>
);
