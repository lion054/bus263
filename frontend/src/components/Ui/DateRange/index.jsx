import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

/*
 * One date picker for the whole site: a single field that opens one dialog with two months.
 * range: tap the start, then the end (bus/flight return, car hire, ...). single: tap one day.
 * Values are local "YYYY-MM-DD" strings. Optional times (car hire) use "HH:MM".
 */

const pad = (n) => String(n).padStart(2, "0");
export const toYmd = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "");
export const fromYmd = (s) => (s ? new Date(`${String(s).slice(0, 10)}T12:00`) : null);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
const sameMonthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1, 12);
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const nice = (s) => (s ? fromYmd(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "");
const nightsBetween = (a, b) => Math.round((fromYmd(b) - fromYmd(a)) / 86400000);

export const TIMES = Array.from({ length: 31 }, (_, i) => {
  const m = 6 * 60 + i * 30; // 06:00 … 21:00
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
});
export const time12 = (t) => {
  const [h, m] = String(t || "10:00").split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
};

const Month = ({ month, start, end, hover, min, max, onPick, onHover, active }) => {
  const first = sameMonthStart(month);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => toYmd(new Date(first.getFullYear(), first.getMonth(), i + 1, 12)))];
  const today = toYmd(new Date());
  const rangeEnd = end || (active === "end" && start && hover && hover > start ? hover : "");
  return (
    <div className="m-dr__month">
      <div className="m-dr__title">{first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</div>
      <div className="m-dr__grid" role="grid">
        {WEEK.map((w) => <span key={w} className="m-dr__dow">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />;
          const off = (min && d < min) || (max && d > max);
          const isStart = d === start, isEnd = d === rangeEnd;
          const inRange = start && rangeEnd && d > start && d < rangeEnd;
          const cls = ["m-dr__day", isStart && "is-start", isEnd && "is-end", inRange && "is-in", d === today && "is-today", start && rangeEnd && isStart && "has-range"].filter(Boolean).join(" ");
          return (
            <button
              type="button"
              key={d}
              className={cls}
              disabled={off}
              aria-pressed={isStart || isEnd}
              aria-label={fromYmd(d).toDateString()}
              onClick={() => onPick(d)}
              onMouseEnter={() => onHover(d)}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const DateRange = ({
  mode = "range",          // "range" | "single"
  start, end,              // "YYYY-MM-DD"
  onChange,                // ({ start, end }) => void
  labels = ["Depart", "Return"],
  min = toYmd(new Date()),
  max,
  endOptional = false,     // range where the end can be left empty (one-way)
  endPlaceholder = "Add return",
  times,                   // { start, end, onChange: ({start,end}) => void } for car hire
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("start");
  const [draft, setDraft] = useState({ start, end });
  const [hover, setHover] = useState("");
  const [view, setView] = useState(() => sameMonthStart(fromYmd(start) || new Date()));
  const [pos, setPos] = useState(null);
  const [narrow, setNarrow] = useState(false);
  const trigger = useRef(null);
  const panel = useRef(null);

  const isRange = mode === "range";
  const openAt = (which) => {
    setDraft({ start, end });
    setActive(which);
    setView(sameMonthStart(fromYmd(which === "end" && end ? end : start) || new Date()));
    setOpen(true);
  };

  const place = () => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const isNarrow = window.innerWidth < 720;
    setNarrow(isNarrow);
    if (isNarrow) return setPos(null);
    const w = 664, h = 470;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    const below = r.bottom + 8 + h < window.innerHeight;
    setPos({ left, top: below ? r.bottom + 8 : Math.max(12, r.top - h - 8) });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onDown = (e) => {
      if (panel.current?.contains(e.target) || trigger.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const commit = (next) => onChange({ start: next.start || "", end: isRange ? next.end || "" : "" });

  const pick = (d) => {
    if (!isRange) {
      setDraft({ start: d, end: "" });
      commit({ start: d });
      setOpen(false);
      return;
    }
    if (active === "start" || !draft.start || d < draft.start) {
      const next = { start: d, end: draft.end && draft.end > d ? draft.end : "" };
      setDraft(next);
      setActive("end");
      commit(next);
      return;
    }
    const next = { start: draft.start, end: d };
    setDraft(next);
    commit(next);
    if (!times) setOpen(false);
    else setActive("start");
  };

  const months = useMemo(() => [view, addMonths(view, 1)], [view]);
  const minMonth = sameMonthStart(fromYmd(min) || new Date());
  const canPrev = view > minMonth;

  const span = isRange && draft.start && draft.end ? nightsBetween(draft.start, draft.end) : 0;

  const body = open && (
    <div
      className={`m-dr__pop${narrow ? " is-sheet" : ""}`}
      ref={panel}
      role="dialog"
      aria-label={isRange ? `${labels[0]} and ${labels[1]}` : labels[0]}
      style={pos ? { left: pos.left, top: pos.top } : undefined}
      onMouseLeave={() => setHover("")}
    >
      <header className="m-dr__head">
        <button type="button" className={`m-dr__tab${active === "start" ? " is-on" : ""}`} onClick={() => setActive("start")}>
          <small>{labels[0]}</small>
          <b>{nice(draft.start) || "Choose date"}{times ? ` · ${time12(times.start)}` : ""}</b>
        </button>
        {isRange && (
          <button type="button" className={`m-dr__tab${active === "end" ? " is-on" : ""}`} onClick={() => setActive("end")}>
            <small>{labels[1]}</small>
            <b>{nice(draft.end) || (endOptional ? endPlaceholder : "Choose date")}{times && draft.end ? ` · ${time12(times.end)}` : ""}</b>
          </button>
        )}
        <button type="button" className="m-dr__x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
      </header>

      <div className="m-dr__nav">
        <button type="button" aria-label="Previous month" disabled={!canPrev} onClick={() => setView(addMonths(view, -1))}>‹</button>
        <button type="button" aria-label="Next month" onClick={() => setView(addMonths(view, 1))}>›</button>
      </div>
      <div className="m-dr__months">
        {months.map((m) => (
          <Month key={toYmd(m)} month={m} start={draft.start} end={draft.end} hover={hover} min={active === "end" && isRange && draft.start ? draft.start : min} max={max} onPick={pick} onHover={setHover} active={active} />
        ))}
      </div>

      <footer className="m-dr__foot">
        {times && (
          <div className="m-dr__times">
            <label>
              <span>{labels[0]} time</span>
              <select value={times.start} onChange={(e) => times.onChange({ start: e.target.value, end: times.end })}>
                {TIMES.map((t) => <option key={t} value={t}>{time12(t)}</option>)}
              </select>
            </label>
            <label>
              <span>{labels[1]} time</span>
              <select value={times.end} onChange={(e) => times.onChange({ start: times.start, end: e.target.value })}>
                {TIMES.map((t) => <option key={t} value={t}>{time12(t)}</option>)}
              </select>
            </label>
          </div>
        )}
        <span className="m-dr__note">
          {span > 0 ? `${span} ${times ? (span === 1 ? "day" : "days") : span === 1 ? "night" : "nights"}` : isRange && active === "end" ? `Now choose ${labels[1].toLowerCase()}` : ""}
        </span>
        {isRange && endOptional && draft.end && (
          <button type="button" className="m-dr__link" onClick={() => { const n = { start: draft.start, end: "" }; setDraft(n); commit(n); }}>
            No {labels[1].toLowerCase()}
          </button>
        )}
        <button type="button" className="m-dr__done" onClick={() => setOpen(false)}>Done</button>
      </footer>
    </div>
  );

  return (
    <div className={`m-dr ${isRange ? "m-dr--range" : "m-dr--single"} ${className}`} ref={trigger}>
      <button type="button" className={`m-dr__field${open && active === "start" ? " is-on" : ""}`} onClick={() => openAt("start")}>
        <span className="m-field__label">{labels[0]}</span>
        <b>{nice(start) || "Choose date"}</b>
        {times && <small>{time12(times.start)}</small>}
      </button>
      {isRange && (
        <button type="button" className={`m-dr__field${open && active === "end" ? " is-on" : ""}`} onClick={() => openAt(start ? "end" : "start")}>
          <span className="m-field__label">{labels[1]}</span>
          <b className={end ? "" : "is-empty"}>{nice(end) || (endOptional ? endPlaceholder : "Choose date")}</b>
          {times && end && <small>{time12(times.end)}</small>}
        </button>
      )}
      {body && createPortal(<>{narrow && <div className="m-dr__scrim" onClick={() => setOpen(false)} />}{body}</>, document.body)}
    </div>
  );
};

export default DateRange;
