import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory, useLocation } from "react-router-dom";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import { haptic } from "../../lib/haptics";
import { addMin, biz, bizToken, daysText, usd } from "../../lib/business";
import { DateStrip, Drawer, Empty, Field, Load, Stat, ymd } from "./ui";
import { Fleet, Routes } from "./Routes";
import { Money, Plan, Settings, Staff } from "./Money";
import CashUp from "./CashUp";
import "./business.css";

const NAV = [
  { key: "today", label: "Today", icon: "home", need: "dashboard" },
  { key: "departures", label: "Departures", icon: "bus", need: "departures" },
  { key: "sell", label: "Sell tickets", icon: "ticket", need: "sell" },
  { key: "routes", label: "Routes & fares", icon: "pin", need: "routes" },
  { key: "fleet", label: "Buses", icon: "seat", need: "fleet" },
  { key: "cashup", label: "Cash-up", icon: "check", need: ["my_cashup", "cashups"] },
  { key: "money", label: "Money", icon: "wallet", need: "money.view" },
  { key: "staff", label: "Team", icon: "user", need: "staff.view" },
  { key: "plan", label: "Plan", icon: "card", need: "plan" },
  { key: "settings", label: "Company page", icon: "flag", need: "settings" },
];
const MOBILE = ["today", "departures", "sell", "cashup", "money"];

const can = (user, what) => {
  if (Array.isArray(what)) return what.some((w) => can(user, w));
  const c = user?.can || [];
  return c.includes("*") || c.includes(what) || (what.includes(".") && c.includes(what.split(".")[0]));
};

/* ------------------------------------------------------------------ Today */

const Trend = ({ data = [] }) => {
  const max = Math.max(1, ...data.map((d) => d.online + d.counter));
  const total = data.reduce((s, d) => s + d.online + d.counter, 0);
  return (
    <div className="b-card">
      <div className="b-card__head">
        <div>
          <h3>Ticket sales</h3>
          <p>Last 14 days · {usd(Math.round(total))}</p>
        </div>
        <div className="b-legend">
          <span>
            <i className="is-online" /> Online
          </span>
          <span>
            <i className="is-counter" /> Counter
          </span>
        </div>
      </div>
      <div className="b-bars" role="img" aria-label="Sales by day">
        {data.map((d) => {
          const day = new Date(d.date + "T00:00");
          return (
            <div key={d.date} className="b-bars__col" title={`${day.toDateString()}: ${usd(d.online)} online, ${usd(d.counter)} counter, ${d.seats} seats`}>
              <div className="b-bars__stack">
                <i className="is-counter" style={{ height: `${(d.counter / max) * 100}%` }} />
                <i className="is-online" style={{ height: `${(d.online / max) * 100}%` }} />
              </div>
              <span>{day.getDate()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Checklist = ({ items, go }) => {
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return null;
  const target = { fleet: "fleet", routes: "routes", payout: "money", staff: "staff", approved: null };
  return (
    <div className="b-card b-check">
      <div className="b-card__head">
        <div>
          <h3>Get ready to sell</h3>
          <p>
            {done} of {items.length} done
          </p>
        </div>
        <div className="b-ring" style={{ "--p": `${(done / items.length) * 100}%` }}>
          <span>{Math.round((done / items.length) * 100)}%</span>
        </div>
      </div>
      <ol>
        {items.map((i) => (
          <li key={i.key} className={i.done ? "is-done" : ""}>
            <span className="b-check__dot">{i.done && <Icon name="check" />}</span>
            <span>{i.label}</span>
            {!i.done && target[i.key] && (
              <button className="b-link" onClick={() => go(target[i.key])}>
                Do it <Icon name="arrow" />
              </button>
            )}
            {!i.done && i.key === "approved" && <em>We'll call you</em>}
          </li>
        ))}
      </ol>
    </div>
  );
};

const DepRow = ({ d, onOpen }) => (
  <button className={`b-dep${d.paused ? " is-paused" : ""}${d.hidden ? " is-hidden" : ""}`} onClick={() => onOpen(d)}>
    <b className="b-dep__time">{d.time}</b>
    <span className="b-dep__route">
      <strong>{d.route}</strong>
      <em>
        {d.vehicle || "No bus"} · {d.bus}
        {d.paused ? " · Paused" : d.hidden ? " · Not on sale yet" : ""}
      </em>
    </span>
    <span className="b-dep__load">
      <Load sold={d.sold} seats={d.seats} />
      <em>
        {d.sold}/{d.seats}
        {d.boarded ? ` · ${d.boarded} on board` : ""}
      </em>
    </span>
    <span className="b-dep__money">{usd(d.money)}</span>
    <Icon name="arrow" className="b-dep__go" />
  </button>
);

const Today = ({ me, go, openTrip }) => {
  const sold = me.today.reduce((s, d) => s + d.sold, 0);
  const seats = me.today.reduce((s, d) => s + d.seats, 0);
  const money = me.today.reduce((s, d) => s + d.money, 0);
  const now = new Date().toTimeString().slice(0, 5);
  const upcoming = me.today.filter((d) => d.time >= addMin(now, -30));
  const hello = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";
  return (
    <div className="b-stack">
      <div className="b-hello">
        <div>
          <h1>
            {hello}, {me.user.name.split(" ")[0]}
          </h1>
          <p>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        {can(me.user, "sell") && (
          <button className="m-btn" onClick={() => go("sell")}>
            <Icon name="ticket" /> Sell a ticket
          </button>
        )}
      </div>
      {me.company.status === "pending" && (
        <div className="b-banner">
          <Icon name="shield" />
          <div>
            <b>You're not on sale yet.</b> Add your buses and routes; we'll check your operator permit and switch you on, usually within one working day.
          </div>
        </div>
      )}
      <Checklist items={me.checklist} go={go} />
      <div className="b-stats">
        <Stat label="Seats sold today" value={sold} sub={seats ? `${Math.round((sold / seats) * 100)}% of ${seats}` : "No departures today"} />
        <Stat label="Ticket money today" value={usd(money)} sub={`${me.today.length} departures`} />
        {me.money && (
          <Stat
            label={me.money.available < 0 ? "Owed to Bus263" : "Available to pay out"}
            value={usd(Math.abs(me.money.available))}
            sub={
              me.money.available < 0
                ? "Plan fee is more than online sales so far"
                : me.money.next_payout
                  ? `Next payout ${new Date(me.money.next_payout + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`
                  : ""
            }
            tone={me.money.available < 0 ? "bad" : "good"}
          />
        )}
        {me.money && <Stat label="Online sales this month" value={usd(me.money.month.online)} sub={`${usd(me.money.month.counter)} at the counter`} />}
      </div>
      <div className="b-split">
        <div className="b-card">
          <div className="b-card__head">
            <div>
              <h3>Still to leave today</h3>
              <p>{upcoming.length ? `${upcoming.length} departures` : "All buses have left"}</p>
            </div>
            <button className="b-link" onClick={() => go("departures")}>
              All departures <Icon name="arrow" />
            </button>
          </div>
          <div className="b-deps">
            {upcoming.slice(0, 8).map((d) => (
              <DepRow key={d.trip_id} d={d} onOpen={(x) => openTrip(x, ymd(new Date()))} />
            ))}
            {!upcoming.length && <p className="b-muted">Nothing left today. Tomorrow's departures are under Departures.</p>}
          </div>
        </div>
        {me.trend && <Trend data={me.trend} />}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- Manifest */

const Manifest = ({ trip, date, onClose, onChange, canSell, sellOn }) => {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    if (!trip) return;
    biz
      .manifest(trip.trip_id, date)
      .then((d) => setList(d.passengers))
      .catch((e) => setMsg(e.message));
  }, [trip, date]);
  useEffect(() => {
    setList(null);
    setQ("");
    load();
  }, [load]);
  const toggle = async (p) => {
    setBusy(p.booking_id);
    try {
      await biz.board(p.booking_id, p.boarded);
      haptic(p.boarded ? "light" : "success");
      setList((l) => l.map((x) => (x.booking_id === p.booking_id ? { ...x, boarded: !x.boarded } : x)));
      onChange && onChange();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy("");
    }
  };
  const boardRef = async (e) => {
    e.preventDefault();
    const hit = (list || []).find((p) => p.booking_id.toLowerCase() === q.trim().toLowerCase());
    if (hit && !hit.boarded) {
      await toggle(hit);
      setQ("");
    }
  };
  const shown = (list || []).filter((p) => !q || `${p.name} ${p.phone} ${p.booking_id} ${p.seats.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const boarded = (list || []).filter((p) => p.boarded).reduce((s, p) => s + p.seats.length, 0);
  const total = (list || []).reduce((s, p) => s + p.seats.length, 0);
  return (
    <Drawer
      open={!!trip}
      onClose={onClose}
      wide
      title={trip ? `${trip.time} · ${trip.route}` : ""}
      sub={trip ? `${new Date(date + "T00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · ${trip.vehicle || ""}` : ""}
      foot={
        <div className="b-foot">
          <span className="b-foot__sum">
            <b>{boarded}</b> of {total} on board
          </span>
          <button className="m-btn m-btn--ghost" onClick={() => window.print()}>
            Print list
          </button>
          {canSell && (
            <button className="m-btn" onClick={() => sellOn(trip, date)}>
              <Icon name="ticket" /> Sell seat
            </button>
          )}
        </div>
      }
    >
      <form className="b-search" onSubmit={boardRef}>
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, seat or booking ref" aria-label="Find passenger" />
      </form>
      {msg && <div className="b-alert">{msg}</div>}
      {!list && <div className="b-skel" style={{ height: 240 }} />}
      {list && !list.length && (
        <Empty icon="seat" title="No passengers yet">
          Paid tickets for this departure appear here as they are sold.
        </Empty>
      )}
      <div className="b-manifest print-area">
        <h2 className="print-only">
          {trip?.time} {trip?.route} · {date} · {trip?.vehicle}
        </h2>
        {shown.map((p) => (
          <div key={p.booking_id} className={`b-pax${p.boarded ? " is-on" : ""}`}>
            <div className="b-pax__seats">{p.seats.join(" ")}</div>
            <div className="b-pax__who">
              <b>{p.name}</b>
              <span>
                {p.phone} · {p.from} → {p.to}
              </span>
              <em>
                <code>{p.booking_id}</code> · {p.channel === "counter" ? `Counter (${p.seller || "staff"})` : "Online"} · {usd(p.amount)}
                {p.nok ? ` · Next of kin ${p.nok}` : ""}
              </em>
            </div>
            <a className="b-iconbtn no-print" href={`tel:${p.phone}`} aria-label={`Call ${p.name}`}>
              <Icon name="phone" />
            </a>
            <button className={`b-board no-print${p.boarded ? " is-on" : ""}`} disabled={busy === p.booking_id} onClick={() => toggle(p)}>
              {p.boarded ? (
                <>
                  <Icon name="check" /> On board
                </>
              ) : (
                "Board"
              )}
            </button>
          </div>
        ))}
      </div>
    </Drawer>
  );
};

/* ----------------------------------------------------------- Departures */

const Departures = ({ me, date, setDate, openTrip, refreshKey }) => {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setList(null);
    biz
      .departures(date)
      .then(setList)
      .catch((e) => setErr(e.message));
  }, [date, refreshKey]);
  const sold = (list || []).reduce((s, d) => s + d.sold, 0);
  const money = (list || []).reduce((s, d) => s + d.money, 0);
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Departures</h1>
          <p>Passenger lists and boarding. Tap a departure to open it.</p>
        </div>
      </div>
      <DateStrip value={date} onChange={setDate} />
      {err && <div className="b-alert">{err}</div>}
      {list && (
        <div className="b-summary">
          <span>
            <b>{list.length}</b> departures
          </span>
          <span>
            <b>{sold}</b> seats sold
          </span>
          <span>
            <b>{usd(money)}</b> taken
          </span>
        </div>
      )}
      <div className="b-card b-card--flush">
        {!list && <div className="b-skel" style={{ height: 300 }} />}
        {list && !list.length && (
          <Empty
            icon="bus"
            title="No departures on this day"
            action={
              can(me.user, "routes") && (
                <a className="m-btn m-btn--ghost" href="?tab=routes">
                  Add a route
                </a>
              )
            }
          >
            Departures come from your routes and the days each one runs.
          </Empty>
        )}
        <div className="b-deps">{list && list.map((d) => <DepRow key={d.trip_id} d={d} onOpen={(x) => openTrip(x, date)} />)}</div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ Sell */

const METHODS = [
  ["cash", "Cash"],
  ["ecocash", "EcoCash"],
  ["innbucks", "InnBucks"],
  ["onemoney", "OneMoney"],
  ["card", "Card"],
];

const SeatMap = ({ layout, picked, toggle }) => (
  <div className="b-seatmap" style={{ "--cols": layout.total_column }}>
    <div className="b-seatmap__front">
      <span>Front</span>
    </div>
    {layout.rowData.map((row) =>
      row.columns.map((c) => {
        const k = `${row.row_no}-${c.column_no}`;
        if (c.column_element === "Driver")
          return (
            <span key={k} className="b-seat is-driver" aria-label="Driver">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="2" />
                <path d="M12 3v7M5 15l5-2M19 15l-5-2" />
              </svg>
            </span>
          );
        if (c.column_element !== "Passenger" || !c.seat_no) return <span key={k} className="b-seat is-gap" />;
        const on = picked.includes(c.seat_no);
        return (
          <button
            key={k}
            type="button"
            className={`b-seat${c.isBooked ? " is-taken" : ""}${on ? " is-on" : ""}`}
            disabled={c.isBooked}
            onClick={() => toggle(c.seat_no)}
            aria-pressed={on}
            aria-label={`Seat ${c.seat_no}${c.isBooked ? " taken" : ""}`}
          >
            {c.seat_no}
          </button>
        );
      }),
    )}
  </div>
);

const Receipt = ({ r, onNew, onClose }) => (
  <Drawer
    open={!!r}
    onClose={onClose}
    title="Ticket sold"
    sub={r ? `${r.seats.length} seat${r.seats.length > 1 ? "s" : ""} · ${usd(r.total)} ${r.method}` : ""}
    foot={
      <div className="b-foot">
        <button className="m-btn m-btn--ghost" onClick={() => window.print()}>
          Print ticket
        </button>
        {r && (
          <a
            className="m-btn m-btn--ghost"
            target="_blank"
            rel="noreferrer"
            href={`https://wa.me/${r.phone.replace(/\D/g, "").replace(/^0/, "263")}?text=${encodeURIComponent(`Your ${r.company} ticket ${r.booking_id}: ${r.from} → ${r.to}, ${r.date} ${r.departs}, seat ${r.seats.join(", ")}. Paid ${usd(r.total)}.`)}`}
          >
            <WhatsAppGlyph width="16" height="16" /> Send
          </a>
        )}
        <button className="m-btn" onClick={onNew}>
          Sell another
        </button>
      </div>
    }
  >
    {r && (
      <div className="b-receipt print-area">
        <div className="b-receipt__head">
          <b>{r.company}</b>
          <span>Bus ticket</span>
        </div>
        <div className="b-receipt__route">
          <div>
            <em>From</em>
            <b>{r.from}</b>
          </div>
          <Icon name="arrow" />
          <div>
            <em>To</em>
            <b>{r.to}</b>
          </div>
        </div>
        <dl>
          <div>
            <dt>Passenger</dt>
            <dd>{r.name}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{new Date(r.date + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</dd>
          </div>
          <div>
            <dt>Departs</dt>
            <dd>{r.departs}</dd>
          </div>
          <div>
            <dt>Seat</dt>
            <dd>{r.seats.join(", ")}</dd>
          </div>
          <div>
            <dt>Bus</dt>
            <dd>{r.bus}</dd>
          </div>
          <div>
            <dt>Paid</dt>
            <dd>
              {usd(r.total)} · {r.method}
            </dd>
          </div>
        </dl>
        <div className="b-receipt__ref">
          <em>Booking reference</em>
          <b>{r.booking_id}</b>
        </div>
        <p className="b-receipt__fine">Sold by {r.seller}. Show this reference when boarding. Track at bus.co.zw/ticket-tracking</p>
      </div>
    )}
  </Drawer>
);

const Sell = ({ me, preset, onSold }) => {
  const [date, setDate] = useState(preset?.date || ymd(new Date()));
  const [deps, setDeps] = useState(null);
  const [find, setFind] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [trip, setTrip] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [map, setMap] = useState(null);
  const [picked, setPicked] = useState([]);
  const [f, setF] = useState({ method: "cash", send_whatsapp: true });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const nameRef = useRef(null);

  useEffect(() => {
    setDeps(null);
    biz
      .departures(date)
      .then((l) => {
        const live = l.filter((d) => !d.paused);
        setDeps(live);
        if (preset?.trip_id && preset.date === date) {
          const t = live.find((d) => d.trip_id === preset.trip_id);
          if (t) {
            setTrip(t);
            setCollapsed(true);
          }
        }
      })
      .catch((e) => setErr(e.message));
  }, [date, preset]);

  useEffect(() => {
    if (!trip) return;
    setFrom(String(trip.stops[0].location_id));
    setTo(String(trip.stops[trip.stops.length - 1].location_id));
    setPicked([]);
  }, [trip]);

  const loadSeats = useCallback(() => {
    if (!trip || !from || !to) return;
    setMap(null);
    biz
      .seats({ trip: trip.trip_id, date, from, to })
      .then(setMap)
      .catch((e) => setErr(e.message));
  }, [trip, date, from, to]);
  useEffect(loadSeats, [loadSeats]);

  const toggle = (s) => {
    haptic("light");
    setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
    setTimeout(() => nameRef.current && !nameRef.current.value && window.innerWidth > 900 && nameRef.current.focus(), 50);
  };
  const isToday = date === ymd(new Date());
  const nowHm = addMin(new Date().toTimeString().slice(0, 5), -30);
  const shownDeps = (deps || []).filter((d) => (!isToday || d.time >= nowHm) && (!find || `${d.time} ${d.route} ${d.stops.map((s) => s.name).join(" ")}`.toLowerCase().includes(find.toLowerCase())));
  const fromIdx = trip ? trip.stops.findIndex((s) => String(s.location_id) === from) : -1;
  const total = map ? map.fare * picked.length : 0;

  const sell = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      const r = await biz.sell({ ...f, trip_id: trip.trip_id, date, from: Number(from), to: Number(to), seats: picked });
      haptic("success");
      setReceipt(r);
      onSold && onSold();
    } catch (x) {
      haptic("error");
      setErr(x.message);
      if (/taken/i.test(x.message)) loadSeats();
    } finally {
      setBusy(false);
    }
  };
  const again = () => {
    setReceipt(null);
    setPicked([]);
    setF((x) => ({ method: x.method, send_whatsapp: x.send_whatsapp }));
    loadSeats();
  };

  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Sell tickets</h1>
          <p>Counter sales go straight onto the passenger list. A seat sold here can never be sold online.</p>
        </div>
      </div>
      <DateStrip
        value={date}
        onChange={(d) => {
          setDate(d);
          setTrip(null);
          setMap(null);
        }}
      />
      <div className="b-pos">
        <div className="b-pos__left">
          <div className="b-card">
            <h3 className="b-step">
              <i>1</i> Departure
            </h3>
            {!deps && <div className="b-skel" style={{ height: 120 }} />}
            {deps && !deps.length && <p className="b-muted">No departures on sale on this day.</p>}
            {deps && deps.length > 6 && (
              <div className="b-search">
                <Icon name="search" />
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Filter by town or time" aria-label="Filter departures" />
              </div>
            )}
            {trip && collapsed ? (
              <button className="b-depchip is-on b-depchip--wide" onClick={() => setCollapsed(false)}>
                <b>{trip.time}</b>
                <span>{trip.route}</span>
                <em>
                  {trip.seats - trip.sold} free · <u>change</u>
                </em>
              </button>
            ) : (
              <div className="b-chiplist">
                {shownDeps.map((d) => (
                  <button
                    key={d.trip_id}
                    className={`b-depchip${trip && trip.trip_id === d.trip_id ? " is-on" : ""}`}
                    onClick={() => {
                      setTrip(d);
                      setCollapsed(true);
                    }}
                  >
                    <b>{d.time}</b>
                    <span>{d.route}</span>
                    <em>{d.seats - d.sold} free</em>
                  </button>
                ))}
                {deps && deps.length > 0 && !shownDeps.length && <p className="b-muted">No departure matches.</p>}
              </div>
            )}
            {trip && (
              <div className="b-grid2 b-mt">
                <Field label="Gets on at">
                  <select value={from} onChange={(e) => setFrom(e.target.value)}>
                    {trip.stops.slice(0, -1).map((s) => (
                      <option key={s.location_id} value={s.location_id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Gets off at">
                  <select value={to} onChange={(e) => setTo(e.target.value)}>
                    {trip.stops.slice(fromIdx + 1).map((s) => (
                      <option key={s.location_id} value={s.location_id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </div>
          {trip && (
            <div className="b-card">
              <div className="b-card__head">
                <h3 className="b-step">
                  <i>2</i> Seats {map && <span className="b-fare">{usd(map.fare)} each</span>}
                </h3>
                <div className="b-legend">
                  <span>
                    <i className="is-free" /> Free
                  </span>
                  <span>
                    <i className="is-picked" /> Picked
                  </span>
                  <span>
                    <i className="is-taken" /> Sold
                  </span>
                </div>
              </div>
              {!map && <div className="b-skel" style={{ height: 360 }} />}
              {map && <SeatMap layout={map.layout} picked={picked} toggle={toggle} />}
            </div>
          )}
        </div>
        <form className="b-pos__right b-card" onSubmit={sell}>
          <h3 className="b-step">
            <i>3</i> Passenger & payment
          </h3>
          <Field label="Passenger name">
            <input ref={nameRef} value={f.name || ""} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" />
          </Field>
          <Field label="Phone">
            <input value={f.phone || ""} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" placeholder="07…" autoComplete="off" />
          </Field>
          <Field label="Email (optional: we email the e-ticket)">
            <input type="email" value={f.email || ""} onChange={(e) => setF({ ...f, email: e.target.value })} inputMode="email" placeholder="name@example.com" autoComplete="off" />
          </Field>
          <details className="b-more">
            <summary>Next of kin (optional)</summary>
            <div className="b-grid2">
              <Field label="Name">
                <input value={f.nok_name || ""} onChange={(e) => setF({ ...f, nok_name: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input value={f.nok_phone || ""} onChange={(e) => setF({ ...f, nok_phone: e.target.value })} inputMode="tel" />
              </Field>
            </div>
          </details>
          <div className="b-field">
            <span>Paid with</span>
            <div className="b-pills">
              {METHODS.map(([k, l]) => (
                <button type="button" key={k} className={f.method === k ? "is-on" : ""} onClick={() => setF({ ...f, method: k })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <label className="b-checkrow">
            <input type="checkbox" checked={!!f.send_whatsapp} onChange={(e) => setF({ ...f, send_whatsapp: e.target.checked })} />
            <span>Send the ticket to the passenger on WhatsApp</span>
          </label>
          <div className="b-total">
            <span>{picked.length ? `${picked.length} seat${picked.length > 1 ? "s" : ""} · ${picked.join(", ")}` : "No seats picked"}</span>
            <b>{usd(total)}</b>
          </div>
          {err && <div className="b-alert">{err}</div>}
          <button className="m-btn b-btn-block b-btn-lg" disabled={busy || !trip || !picked.length}>
            {busy ? "Selling…" : picked.length ? `Take ${usd(total)} & issue ticket` : "Pick a seat"}
          </button>
        </form>
      </div>
      <Receipt r={receipt} onNew={again} onClose={again} />
    </div>
  );
};

/* ------------------------------------------------------------------ Shell */

export default function Console() {
  const history = useHistory();
  const { search } = useLocation();
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTabState] = useState(new URLSearchParams(search).get("tab") || "today");
  const [trip, setTrip] = useState(null);
  const [date, setDate] = useState(ymd(new Date()));
  const [sellPreset, setSellPreset] = useState(null);
  const [more, setMore] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(
    () =>
      biz
        .me()
        .then(setMe)
        .catch((e) => {
          if (e.status === 401) history.replace("/business#start");
          else setErr(e.message);
        }),
    [history],
  );
  useEffect(() => {
    if (!bizToken()) {
      history.replace("/business#start");
      return;
    }
    load();
  }, [load, history]);
  useEffect(() => {
    document.title = me ? `${me.company.name} · Bus263 for Business` : "Bus263 for Business";
  }, [me]);

  const setTab = (t) => {
    setTabState(t);
    setMore(false);
    history.replace(`/business/app?tab=${t}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openTrip = (t, d) => {
    setDate(d);
    setTrip(t);
  };
  const sellOn = (t, d) => {
    setTrip(null);
    setSellPreset({ trip_id: t.trip_id, date: d });
    setTab("sell");
  };
  const logout = async () => {
    await biz.logout();
    history.push("/business");
  };

  const nav = useMemo(() => (me ? NAV.filter((n) => can(me.user, n.need)) : []), [me]);
  useEffect(() => {
    if (me && nav.length && !nav.find((n) => n.key === tab)) setTabState(nav[0].key);
  }, [me, nav, tab]);

  if (err)
    return (
      <div className="b-app b-app--center">
        <Empty
          icon="headset"
          title="We couldn't load your account"
          action={
            <button className="m-btn" onClick={() => window.location.reload()}>
              Try again
            </button>
          }
        >
          {err}
        </Empty>
      </div>
    );
  if (!me)
    return (
      <div className="b-app b-app--center">
        <div className="b-loader" aria-label="Loading" />
      </div>
    );

  const brand = me.company.plan.branding && me.company.color ? { "--accent": me.company.color, "--accent-hover": me.company.color } : undefined;
  const mobile = nav.filter((n) => MOBILE.includes(n.key));
  const rest = nav.filter((n) => !MOBILE.includes(n.key));

  return (
    <div className="b-app" style={brand}>
      <aside className="b-side">
        <Link to="/business" className="b-side__brand">
          {me.company.logo ? <img src={me.company.logo} alt="" /> : <span className="b-side__mono">{me.company.name.slice(0, 1)}</span>}
          <span>
            <b>{me.company.name}</b>
            <em>{me.company.status === "active" ? "Live on Bus263" : me.company.status === "pending" ? "Waiting for approval" : "Suspended"}</em>
          </span>
        </Link>
        <nav>
          {nav.map((n) => (
            <button key={n.key} className={tab === n.key ? "is-on" : ""} onClick={() => setTab(n.key)}>
              <Icon name={n.icon} /> {n.label}
            </button>
          ))}
        </nav>
        <div className="b-side__foot">
          {me.company.in_trial && (
            <div className="b-trial">
              <b>{me.company.plan.name} trial</b>
              <span>Free until {new Date(me.company.trial_ends + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
            </div>
          )}
          <div className="b-side__me">
            <span className="b-avatar">{me.user.name.slice(0, 1)}</span>
            <span>
              <b>{me.user.name}</b>
              <em>{me.user.role_label}</em>
            </span>
            <button className="b-iconbtn" onClick={logout} aria-label="Sign out" title="Sign out">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <header className="b-top">
        <span className="b-top__brand">
          {me.company.logo ? <img src={me.company.logo} alt="" /> : <span className="b-side__mono">{me.company.name.slice(0, 1)}</span>}
          <b>{me.company.name}</b>
        </span>
        <button className="b-iconbtn" onClick={logout} aria-label="Sign out">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
        </button>
      </header>

      <main className="b-main">
        {tab === "today" && <Today me={me} go={setTab} openTrip={openTrip} />}
        {tab === "departures" && <Departures me={me} date={date} setDate={setDate} openTrip={openTrip} refreshKey={refreshKey} />}
        {tab === "sell" && <Sell me={me} preset={sellPreset} onSold={() => setRefreshKey((k) => k + 1)} />}
        {tab === "routes" && <Routes me={me} reload={load} go={setTab} />}
        {tab === "fleet" && <Fleet me={me} reload={load} />}
        {tab === "cashup" && <CashUp me={me} canAll={can(me.user, "cashups")} />}
        {tab === "money" && <Money me={me} reload={load} />}
        {tab === "staff" && <Staff me={me} reload={load} go={setTab} />}
        {tab === "plan" && <Plan me={me} reload={load} />}
        {tab === "settings" && <Settings me={me} reload={load} />}
      </main>

      <nav className="b-tabbar">
        {mobile.map((n) => (
          <button key={n.key} className={tab === n.key ? "is-on" : ""} onClick={() => setTab(n.key)}>
            <Icon name={n.icon} />
            <span>{n.label.split(" ")[0]}</span>
          </button>
        ))}
        {rest.length > 0 && (
          <button className={rest.find((n) => n.key === tab) ? "is-on" : ""} onClick={() => setMore(true)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
            <span>More</span>
          </button>
        )}
      </nav>
      <Drawer open={more} onClose={() => setMore(false)} title="More">
        <div className="b-morelist">
          {rest.map((n) => (
            <button key={n.key} onClick={() => setTab(n.key)}>
              <Icon name={n.icon} /> {n.label} <Icon name="arrow" />
            </button>
          ))}
        </div>
      </Drawer>

      <Manifest trip={trip} date={date} onClose={() => setTrip(null)} onChange={() => setRefreshKey((k) => k + 1)} canSell={can(me.user, "sell")} sellOn={sellOn} />
    </div>
  );
}

export { daysText };
