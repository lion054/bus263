import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory, useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import Portal from "../../components/Ui/Portal";
import RequestSheet from "../../components/Ui/RequestSheet";
import DateRange from "../../components/Ui/DateRange";
import PassMap from "./PassMap";
import RoutePass from "./RoutePass";
import { haptic } from "../../lib/haptics";
import {
  addDays,
  cachedMobilityConfig,
  dayText,
  fetchCityRoutes,
  fetchPasses,
  mobilityConfig,
  fetchRoutes,
  money,
  placeMatch,
  prettyDate,
  requestRoute,
  timeWindow,
  wantRoute,
  ymd,
} from "../../lib/mobility";

const tierPrice = (p, pax) => {
  const t = (p?.tiers || []).find((x) => pax >= x.min && (x.max == null || pax <= x.max));
  if (!t) return Number(p?.price || 0);
  return t.per === "person" ? pax * t.price : t.price;
};
const tierLabel = (t) => `${t.max == null ? `${t.min}+` : t.min === t.max ? t.min : `${t.min}–${t.max}`} ${t.max === 1 ? "person" : "people"}`;

const SAVED = "bus:customer";
const WANTED = "bus:wanted-routes";
const readJson = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "") ?? d;
  } catch (e) {
    return d;
  }
};
const WEEK = [1, 2, 3, 4, 5, 6, 7];
const DAY_SHORT = ["", "M", "T", "W", "T", "F", "S", "S"];
const DAY_NAME = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Which section a pass belongs in. */
const kindOf = (p) => (p.period === "Commute" ? "commute" : p.period === "Transfer" ? "transfer" : p.period === "Daily" ? "city" : "bus");
const FROM_OLD = { Daily: "city", Transfer: "transfer", Weekly: "bus", Monthly: "bus", Commute: "commute" };

/** Small dialog for route requests and "I want this too". */
const Sheet = ({ open, onClose, label, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("m-noscroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("m-noscroll");
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <Portal>
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label={label} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="m-sheet__panel">
          <button type="button" className="m-sheet__close" onClick={onClose} aria-label="Close">
            <Icon name="plus" />
          </button>
          {children}
        </div>
      </div>
    </Portal>
  );
};

const Field = ({ label, error, wide, children }) => (
  <label className={`m-in${wide ? " m-in--wide" : ""}${error ? " is-bad" : ""}`}>
    <span>{label}</span>
    {children}
    {error && <small>{error}</small>}
  </label>
);

/** "Request a route" and "I want this too" share the person's details. */
const RouteForm = ({ city, route, prefill, onDone, onClose }) => {
  const saved = readJson(SAVED, {});
  const [f, setF] = useState({
    from: prefill?.from || "",
    to: prefill?.to || "",
    depart_time: route?.depart_time || "06:30",
    return_time: route?.return_time || "17:00",
    weekdays: [1, 2, 3, 4, 5],
    pickup_area: "",
    name: saved.name || "",
    phone: saved.phone || "",
    website: "",
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggleDay = (d) => setF((x) => ({ ...x, weekdays: x.weekdays.includes(d) ? x.weekdays.filter((y) => y !== d) : [...x.weekdays, d].sort() }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      const res = route ? await wantRoute(route.id, f) : await requestRoute({ ...f, city });
      localStorage.setItem(SAVED, JSON.stringify({ ...saved, name: f.name, phone: f.phone }));
      const ids = new Set(readJson(WANTED, []));
      if (res.route) ids.add(res.route.id);
      localStorage.setItem(WANTED, JSON.stringify([...ids]));
      haptic("success");
      setDone(res);
      onDone(res.route);
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const r = done.route;
    return (
      <div className="m-sheet__done">
        <span className="m-sheet__tick">
          <Icon name="check" />
        </span>
        <h3>{done.added === false ? "You're already on this route" : done.merged ? "Someone already asked for this route" : route ? "You're on the list" : "Route requested"}</h3>
        {r && (
          <p className="m-sheet__muted">
            <b>
              {r.from} → {r.to}
            </b>
            <br />
            {r.wanted} {r.wanted === 1 ? "person wants" : "people want"} this route{r.offered > 0 ? ` · ${r.offered} seats already offered by drivers` : ""}.
            {done.merged && done.added !== false && " We added you to it, so it counts as one more person."}
          </p>
        )}
        <p className="m-sheet__muted">Verified drivers see this demand and bid for it. We'll WhatsApp you when a driver takes the route, so you can book your seat.</p>
        <div className="m-sheet__actions">
          <button type="button" className="m-btn m-btn--ghost" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="m-kicker">{route ? "I want this route too" : "Request a route"}</p>
      <h3 className="m-sheet__title">{route ? `${route.from} → ${route.to}` : "Where do you need a ride every day?"}</h3>
      {route ? (
        <p className="m-sheet__muted m-rf__lead">
          Riders so far need pick-up at <b>{timeWindow(route.depart_window, route.depart_time)}</b>
          {route.return_window ? `, home at ${timeWindow(route.return_window)}` : ""} · {dayText(route.weekdays)}. {route.wanted} {route.wanted === 1 ? "person wants" : "people want"} it. Give your
          own times: drivers plan the run around everyone's.
        </p>
      ) : (
        <p className="m-sheet__muted m-rf__lead">Tell us where you're picked up and where you go. Others who need the same route can join, and verified drivers bid to run it.</p>
      )}
      <div className="m-pass__opts">
        {!route && (
          <>
            <Field label="Pick-up area (suburb)" error={errors.from}>
              <input value={f.from} onChange={set("from")} placeholder="e.g. Chitungwiza" autoComplete="off" />
            </Field>
            <Field label="Going to" error={errors.to}>
              <input value={f.to} onChange={set("to")} placeholder="e.g. Town CBD" autoComplete="off" />
            </Field>
          </>
        )}
        <Field label={route ? "Your pick-up time" : "Pick-up time"} error={errors.depart_time}>
          <input type="time" value={f.depart_time} onChange={set("depart_time")} />
        </Field>
        <Field label={route ? "Your home time" : "Home time (optional)"} error={errors.return_time}>
          <input type="time" value={f.return_time} onChange={set("return_time")} />
        </Field>
        {!route && (
          <div className="m-in m-in--wide">
            <span>Days</span>
            <div className="m-days" role="group" aria-label="Days">
              {WEEK.map((d) => (
                <button key={d} type="button" aria-label={DAY_NAME[d]} aria-pressed={f.weekdays.includes(d)} className={f.weekdays.includes(d) ? "is-on" : ""} onClick={() => toggleDay(d)}>
                  {DAY_SHORT[d]}
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label="Your street or area (so drivers can plan pick-ups)" error={errors.pickup_area} wide>
          <input value={f.pickup_area} onChange={set("pickup_area")} placeholder="e.g. Unit L, near the shops" autoComplete="off" />
        </Field>
        <Field label="Your name" error={errors.name}>
          <input value={f.name} onChange={set("name")} autoComplete="name" />
        </Field>
        <Field label="Phone (WhatsApp)" error={errors.phone}>
          <input value={f.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="+263 77 123 4567" />
        </Field>
        <input className="m-hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} aria-hidden="true" />
      </div>
      {errors._ && <p className="m-sheet__err">{errors._}</p>}
      <button className="m-btn m-btn--block m-btn--lg m-rf__btn" disabled={busy} data-haptic="medium">
        {busy ? "Sending…" : route ? "Count me in" : "Request this route"}
      </button>
      <p className="m-sheet__fine">Free, no payment. Your number is only used to tell you when a driver takes the route.</p>
    </form>
  );
};

/** Short facts shown on the pass page. */
const passFacts = (p) =>
  p.period === "Commute"
    ? [
        ["clock", `Pick-up ${p.depart_time}${p.return_time ? ` · home ${p.return_time}` : ""}`],
        ["calendar", dayText(p.weekdays)],
        ...(p.vehicle ? [["car", p.vehicle]] : []),
        ...(p.seats ? [["user", `${p.seats} seats`]] : []),
      ]
    : [
        ["pass", p.period === "Transfer" ? "One transfer" : `${p.period} pass`],
        ...(p.scope ? [["pin", p.scope]] : []),
        ...(p.rides ? [["check", `${p.rides}${/ride/i.test(p.rides) || /group/i.test(p.rides) ? "" : " rides"}`]] : []),
      ];

/** What the customer agrees to before paying for a pass. */
const passTerms = (p, total) => {
  const fee = "Our booking fee is included in the total and is not refundable.";
  if (p.period === "Commute")
    return [
      `You pay ${money(total)} now for the period shown. Your seat is reserved the moment you pay.`,
      "The driver picks you up at the agreed point and time on the days shown. Be ready 5 minutes early: the driver may leave after waiting 5 minutes to keep everyone on time.",
      "Days you miss are not refunded. If the driver misses a day, that day is credited to your next period or refunded.",
      "Cancel before the first trip for a full refund of the pass price. After the first trip, the rest of the period is not refunded.",
      "The pass is for you only and can't be shared. Show it on your phone when you board if asked.",
      fee,
    ];
  if (p.period === "Transfer")
    return [
      `You pay ${money(total)} now. The transfer is confirmed the moment you pay.`,
      "For airport pick-ups the driver tracks your flight and waits up to 60 minutes after landing. Send your flight number on WhatsApp after booking.",
      "Luggage: one large bag and one carry-on per person. Tell us before the day about extra or oversized luggage.",
      "Free cancellation up to 24 hours before the transfer, with a full refund of the price. No refund within 24 hours or if you don't show up.",
      fee,
    ];
  return [
    `You pay ${money(total)} now. The pass is active from the start date shown.`,
    "Valid on the partner vehicles and routes listed for this pass. Show the pass on your phone when you board.",
    "The pass is for one person and can't be shared or transferred.",
    "Cancel before the start date for a full refund of the pass price. Once it has started, it is not refunded.",
    fee,
  ];
};

const Passes = () => {
  const { search } = useLocation();
  const history = useHistory();
  const q = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
  const [state, setState] = useState({ loading: true, all: [] });
  const [cityRoutes, setCityRoutes] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [tab, setTab] = useState(FROM_OLD[q.period] || q.tab || "");
  const [from, setFrom] = useState(q.from || "");
  const [to, setTo] = useState(q.to || "");
  const [pick, setPick] = useState(null);
  const [routeSheet, setRouteSheet] = useState(null); // {route?} | {prefill}
  const [wanted, setWanted] = useState(() => new Set(readJson(WANTED, [])));
  const [start, setStart] = useState(ymd(addDays(new Date(), 1)));
  const [line, setLine] = useState("");
  const [plan, setPlan] = useState("month");
  const [pax, setPax] = useState(2);
  const [endDay, setEndDay] = useState(ymd(addDays(new Date(), 3)));
  const dayCount = Math.max(1, Math.round((new Date(`${endDay}T12:00`) - new Date(`${start}T12:00`)) / 86400000) + 1);
  const results = useRef(null);

  useEffect(() => {
    let alive = true;
    // every pass once (a small list): the map and the city picker need all cities
    Promise.all([fetchPasses({}), fetchCityRoutes({}).catch(() => ({ data: [] }))])
      .then(([p, r]) => {
        if (!alive) return;
        setState({ loading: false, all: p.data || [] });
        setCityRoutes(r.data || []);
      })
      .catch(() => alive && setState({ loading: false, all: [] }));
    return () => {
      alive = false;
    };
  }, []);

  // cities that sell passes, and the one chosen (?city= takes an id or a name)
  const cities = useMemo(() => {
    const m = new Map();
    state.all.forEach((p) => {
      const c = m.get(p.location_id) || { id: p.location_id, name: p.city || "", count: 0 };
      c.count += 1;
      m.set(p.location_id, c);
    });
    // a city's kombi routes count as one more thing to buy there
    cityRoutes.forEach((r) => {
      if (!m.has(r.location_id)) m.set(r.location_id, { id: r.location_id, name: r.city || "", count: 0 });
      const c = m.get(r.location_id);
      if (!c.routes) {
        c.routes = true;
        c.count += 1;
      }
    });
    return [...m.values()].sort((a, b) => b.count - a.count);
  }, [state.all, cityRoutes]);
  const sel = useMemo(() => {
    const v = String(q.city || "")
      .trim()
      .toLowerCase();
    if (!v) return null;
    return cities.find((c) => String(c.id) === v) || cities.find((c) => c.name.toLowerCase().startsWith(v)) || null;
  }, [cities, q.city]);
  const selRoutes = useMemo(() => (sel ? cityRoutes.filter((r) => r.location_id === sel.id) : []), [cityRoutes, sel]);
  const pickCity = useCallback((c) => history.replace(`/passes?city=${c.id}${tab ? `&tab=${tab}` : ""}`), [history, tab]);
  const data = useMemo(() => (sel ? state.all.filter((p) => p.location_id === sel.id) : state.all), [state.all, sel]);
  useEffect(() => {
    let alive = true;
    if (!sel) {
      setRoutes([]);
      return undefined;
    }
    fetchRoutes({ city: sel.id })
      .then((r) => alive && setRoutes(r.data || []))
      .catch(() => alive && setRoutes([]));
    return () => {
      alive = false;
    };
  }, [sel]);

  const city = sel ? sel.name.split(",")[0] : "";
  const close = useCallback(() => setPick(null), []);
  const closeRoute = useCallback(() => setRouteSheet(null), []);

  const searching = !!(from.trim() || to.trim());
  const matches = (x) => placeMatch(x.from, from) && placeMatch(x.to, to);
  const byKind = (k) => data.filter((p) => kindOf(p) === k);
  // places in the chosen city for the From / To suggestions: kombi stops, commute stops, requested routes; Town first
  const cityPlaces = useMemo(() => {
    const inCity = (x) => !sel || String(x.location_id ?? sel.id) === String(sel.id);
    const names = [...selRoutes, ...data.filter((p) => kindOf(p) === "commute").filter(inCity), ...routes.filter(inCity)]
      .flatMap((x) => [x.from, x.to])
      .map((v) => (v || "").trim())
      .filter(Boolean);
    const seen = new Map();
    names.forEach((v) => seen.has(v.toLowerCase()) || seen.set(v.toLowerCase(), v));
    const list = [...seen.values()].filter((v) => !/^town$/i.test(v)).sort((a, b) => a.localeCompare(b));
    return sel ? ["Town", ...list] : list;
  }, [sel, selRoutes, routes, data]);
  const commute = byKind("commute").filter(matches);
  const cityPasses = byKind("city");
  const transfers = byKind("transfer");
  const busPasses = byKind("bus");
  const openRoutes = routes.filter(matches);
  const show = (k) => !tab || tab === k;

  const TABS = [
    ["", "All"],
    ...(selRoutes.length ? [["route", "Route passes"]] : []),
    ["commute", "Commute passes"],
    ["city", "City passes"],
    ["transfer", "Transfers"],
    ...(busPasses.length ? [["bus", "Bus passes"]] : []),
  ];

  const [passFeeRate, setPassFeeRate] = useState(() => cachedMobilityConfig()?.pass_fee ?? 1);
  const [coverPct, setCoverPct] = useState(() => cachedMobilityConfig()?.payout_cover_pct ?? 5);
  useEffect(() => {
    mobilityConfig()
      .then((c) => {
        if (c && c.pass_fee !== undefined) setPassFeeRate(Number(c.pass_fee));
        if (c && c.payout_cover_pct !== undefined) setCoverPct(Number(c.payout_cover_pct));
      })
      .catch(() => {});
  }, []);
  const open = (p) => {
    setLine("");
    if (p.period === "Commute") setPlan(p.price_month ? "month" : "week");
    setPick(p);
  };
  const onRouteSaved = (r) => {
    if (!r) return;
    setRoutes((rs) => [r, ...rs.filter((x) => x.id !== r.id)]);
    setWanted((w) => new Set([...w, r.id]));
  };
  const swap = () => {
    setFrom(to);
    setTo(from);
  };
  const goToPass = (id) => {
    setTab("commute");
    setFrom("");
    setTo("");
    setTimeout(() => document.getElementById(`pass-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };
  const requestThis = () => (sel ? setRouteSheet({ prefill: { from, to } }) : history.push("/?tab=pass#search"));

  const commuteEnd =
    pick?.period === "Commute"
      ? plan === "month"
        ? addDays(new Date(new Date(`${start}T12:00`).setMonth(new Date(`${start}T12:00`).getMonth() + 1)), -1)
        : addDays(new Date(`${start}T12:00`), 6)
      : null;
  const baseLines = !pick
    ? []
    : pick.period === "Commute"
      ? [
          ["Route", `${pick.from} → ${pick.to}`],
          ["Driver", `${pick.operator}${pick.vehicle ? ` · ${pick.vehicle}` : ""}`],
          ["Times", `Pick-up ${pick.depart_time}${pick.return_time ? ` · home ${pick.return_time}` : ""} · ${dayText(pick.weekdays)}`],
          ["Covers", `${prettyDate(start)} – ${prettyDate(ymd(commuteEnd))}`],
          ...(line ? [["Pick-up at", line]] : []),
        ]
      : pick.period === "Transfer"
        ? [
            ["Date", prettyDate(start)],
            ["People", String(pick.tiers?.length ? pax : pick.rides)],
            [pick.tiers?.length ? "Price" : "Price from", money(pick.tiers?.length ? tierPrice(pick, pax) : pick.price)],
            ...(line ? [[pick.scope === "Airport" ? "Flight & stay" : "Pick-up & drop-off", line]] : []),
          ]
        : pick.period === "Daily"
          ? [
              ["Days", `${prettyDate(start)} – ${prettyDate(endDay)} · ${dayCount} day${dayCount > 1 ? "s" : ""}`],
              ["Price per day", money(pick.price)],
              ...(pick.operator ? [["Run by", pick.operator]] : []),
              ...(line ? [["Staying at", line]] : []),
            ]
          : [["Starts", prettyDate(start)], ["Price", money(pick.price)], ...(line ? [["Line", line]] : [])];
  // Bus booking fee: per person for transfers, per pass otherwise (the server adds the same)

  const baseEstimate = !pick
    ? 0
    : pick.period === "Commute"
      ? plan === "month"
        ? pick.price_month
        : pick.price
      : pick.period === "Transfer" && pick.tiers?.length
        ? tierPrice(pick, pax)
        : pick.period === "Daily"
          ? dayCount * pick.price
          : pick.price;
  // $1 per pass per person + the cost of paying the partner (Bus263 pays it); the server charges the same
  const passFee = !pick ? 0 : Math.round((Number(passFeeRate) * (pick.period === "Transfer" ? pax : 1) + (Number(baseEstimate) * Number(coverPct)) / 100) * 100) / 100;
  const estimate = pick ? Math.round((Number(baseEstimate) + passFee) * 100) / 100 : 0;
  const sheetLines = baseLines && passFee > 0 ? [...baseLines, ["Booking fee", money(passFee)]] : baseLines;
  const setDays = (n) => setEndDay(ymd(addDays(new Date(`${start}T12:00`), n - 1)));

  return (
    <Layout title={city ? `${city} passes: commute, city and transfers` : "Passes: commute, city and transfers"}>
      <div className="m-pt" hidden={!!pick}>
        <header className="m-pt__hero">
          <Container>
            <div className="m-pt__top">
              <div className="m-pt__intro">
                <div className="m-pt__heroIn">
                  <div>
                    <p className="m-pt__kicker">Passes &amp; transfers</p>
                    <h1>{city || "Choose your city"}</h1>
                    <p className="m-pt__lead">Get picked up at home and taken to work and back by a verified driver, paid by the week or month. Visiting? Take a city pass and ride around town.</p>
                  </div>
                </div>
                <div className="m-pt__cities" role="group" aria-label="City">
                  {cities.map((c) => (
                    <button key={c.id} type="button" className={sel?.id === c.id ? "is-on" : ""} aria-pressed={sel?.id === c.id} onClick={() => pickCity(c)}>
                      {c.name.split(",")[0]}
                      <small>{c.count}</small>
                    </button>
                  ))}
                </div>

                <form
                  className="m-rs"
                  role="search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setTab((t) => (t === "commute" || !t ? t : "commute"));
                    results.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <label className="m-rs__f">
                    <Icon name="home" />
                    <span className="sr-only">Pick-up area</span>
                    <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From: your suburb" list="m-rs-from" autoComplete="off" />
                  </label>
                  <button type="button" className="m-rs__swap" onClick={swap} aria-label="Swap from and to">
                    <Icon name="swap" />
                  </button>
                  <label className="m-rs__f">
                    <Icon name="flag" />
                    <span className="sr-only">Going to</span>
                    <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="To: work, school, town" list="m-rs-to" autoComplete="off" />
                  </label>
                  <button className="m-rs__go" data-haptic="light">
                    <Icon name="search" /> Find a route
                  </button>
                  <datalist id="m-rs-from">
                    {cityPlaces
                      .filter((v) => v !== to)
                      .map((v) => (
                        <option key={v} value={v} />
                      ))}
                  </datalist>
                  <datalist id="m-rs-to">
                    {cityPlaces
                      .filter((v) => v !== from)
                      .map((v) => (
                        <option key={v} value={v} />
                      ))}
                  </datalist>
                </form>
                <ul className="m-pt__perks">
                  <li>
                    <Icon name="check" /> Verified drivers
                  </li>
                  <li>
                    <Icon name="check" /> Pay by EcoCash, OneMoney or card
                  </li>
                  <li>
                    <Icon name="check" /> Pass on your phone
                  </li>
                </ul>
              </div>
              <PassMap cities={cities} city={sel} passes={data} routes={routes} kombi={selRoutes} onPick={pickCity} />
            </div>

            <nav className="m-pt__filters" aria-label="Filter">
              {TABS.map(([id, l]) => (
                <button key={l} type="button" aria-pressed={tab === id} className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}>
                  {l}
                </button>
              ))}
            </nav>
          </Container>
        </header>

        <Container>
          <div ref={results} />
          {state.loading && (
            <div className="m-pt__grid">
              {[0, 1, 2].map((i) => (
                <div key={i} className="m-skel-card" style={{ height: 300, borderRadius: 20 }} />
              ))}
            </div>
          )}

          {!state.loading && show("route") && selRoutes.length > 0 && (
            <section className="m-pt__sec" id="route">
              <div className="m-pt__secHead">
                <h2>Route passes</h2>
                <p>Ride your kombi route as often as you like. Two routes? Put both on one pass. Week and month passes ride free at weekends.</p>
              </div>
              <RoutePass routes={selRoutes} city={city} feePerPass={passFeeRate} coverPct={coverPct} />
            </section>
          )}

          {!state.loading && show("commute") && (
            <section className="m-pt__sec" id="commute">
              <div className="m-pt__secHead m-pt__secHead--row">
                <div>
                  <h2>Commute passes</h2>
                  <p>A verified driver picks you up at home, takes you to work or school and brings you back. Pay by the week or the month.</p>
                </div>
                <button
                  type="button"
                  className="m-pt__ask"
                  onClick={() => (sel ? setRouteSheet({ prefill: { from, to } }) : document.querySelector(".m-pt__cities")?.scrollIntoView({ behavior: "smooth", block: "center" }))}
                  data-haptic="light"
                >
                  <Icon name="plus" /> Request a route
                </button>
              </div>

              {!searching && commute.length === 0 && openRoutes.length === 0 && (
                <ol className="m-how">
                  <li>
                    <b>Search your route.</b> See if a driver already runs it and book a seat.
                  </li>
                  <li>
                    <b>Not there? Request it.</b> Neighbours and colleagues who need it tap "I want this too".
                  </li>
                  <li>
                    <b>Drivers take the seats.</b> Verified drivers bid for routes with demand. You get a WhatsApp when yours is running.
                  </li>
                </ol>
              )}

              {commute.length > 0 && (
                <div className="m-pt__grid">
                  {commute.map((p) => {
                    const full = p.seats_left <= 0;
                    return (
                      <article className="m-cm" id={`pass-${p.id}`} key={p.id}>
                        <div className="m-cm__route">
                          <span>{p.from}</span>
                          <i aria-hidden="true" />
                          <span>{p.to}</span>
                        </div>
                        <p className="m-od__times">
                          <span className="m-od__time">
                            <Icon name="clock" /> {p.depart_time}
                          </span>
                          {p.return_time && <span>home {p.return_time}</span>}
                          <span>{dayText(p.weekdays)}</span>
                        </p>
                        <p className="m-cm__op">
                          <Icon name="shield" /> {p.operator}
                          {p.vehicle ? ` · ${p.vehicle}` : ""}
                        </p>
                        <div className="m-cm__seats" aria-label={`${p.seats_left} of ${p.seats} seats left`}>
                          <div>
                            <i style={{ width: `${(100 * (p.seats - p.seats_left)) / Math.max(1, p.seats)}%` }} />
                          </div>
                          <small>{full ? "Full" : `${p.seats_left} of ${p.seats} seats left`}</small>
                        </div>
                        <div className="m-cm__prices">
                          <div>
                            <b>{money(p.price)}</b>
                            <small>per week</small>
                          </div>
                          {p.price_month && (
                            <div>
                              <b>{money(p.price_month)}</b>
                              <small>per month{p.price_month < p.price * 4.33 ? ` · save ${Math.round(100 - (100 * p.price_month) / (p.price * 4.33))}%` : ""}</small>
                            </div>
                          )}
                        </div>
                        {p.description && <p className="m-pc__desc">{p.description}</p>}
                        <button type="button" className={`m-pc__btn${full ? "" : " is-primary"}`} disabled={full} onClick={() => open(p)} data-haptic="medium">
                          {full ? "Full: back the route below" : "Get this pass"}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              {searching && commute.length === 0 && (
                <div className="m-nomatch">
                  <Icon name="search" />
                  <div>
                    <b>
                      No driver runs {from || "…"} → {to || "…"} yet.
                    </b>
                    <p>
                      {openRoutes.length
                        ? "Someone has already asked for it: add yourself below so drivers see the demand."
                        : "Request it. When enough people back a route, verified drivers bid to run it."}
                    </p>
                  </div>
                  {!openRoutes.length && (
                    <button type="button" className="m-tr__btn" onClick={requestThis} data-haptic="medium">
                      Request this route
                    </button>
                  )}
                </div>
              )}

              {openRoutes.length > 0 && (
                <div className="m-rq">
                  <div className="m-rq__head">
                    <h3>Requested routes</h3>
                    <p>People waiting for a driver. Back a route to move it up; drivers take the routes with the most demand first.</p>
                  </div>
                  <div className="m-rq__table" role="table" aria-label="Requested routes">
                    <div className="m-rq__row m-rq__row--head" role="row">
                      <span role="columnheader">Route</span>
                      <span role="columnheader">Pick-up</span>
                      <span role="columnheader">Riders</span>
                      <span role="columnheader" className="sr-only">
                        Action
                      </span>
                    </div>
                    {openRoutes.map((r) => {
                      const mine = wanted.has(r.id);
                      const taken = Math.min(r.offered, r.wanted);
                      const bookable = r.bids.find((b) => b.seats_left > 0);
                      return (
                        <div className="m-rq__row" role="row" key={r.id}>
                          <div role="cell" className="m-rq__route">
                            <b>
                              {r.from} <span aria-hidden="true">→</span> {r.to}
                            </b>
                            <small>
                              {dayText(r.weekdays)}
                              {r.bids.length > 0 && ` · ${r.bids.length} driver${r.bids.length > 1 ? "s" : ""} from ${money(r.bids[0].price)}/wk`}
                            </small>
                          </div>
                          <div role="cell" className="m-rq__time">
                            <b>{timeWindow(r.depart_window, r.depart_time)}</b>
                            <small>{r.return_window ? `home ${timeWindow(r.return_window)}` : "one way"}</small>
                          </div>
                          <div role="cell" className="m-rq__demand">
                            <div className="m-rq__nums">
                              <span>
                                <b>{r.wanted}</b> want it
                              </span>
                              <span className="is-taken">
                                <b>{taken}</b> taken
                              </span>
                              <span className={r.open ? "is-open" : "is-done"}>
                                <b>{r.open}</b> open
                              </span>
                            </div>
                            <div className="m-rq__bar" aria-hidden="true">
                              <i style={{ width: `${r.wanted ? (100 * taken) / r.wanted : 0}%` }} />
                            </div>
                            <small>1 asked{r.wanted > 1 ? ` · ${r.wanted - 1} want it too` : ""}</small>
                          </div>
                          <div role="cell" className="m-rq__act">
                            {bookable && (
                              <button type="button" className="m-rq__book" onClick={() => goToPass(bookable.id)} data-haptic="light">
                                Book a seat
                              </button>
                            )}
                            {mine ? (
                              <span className="m-rq__mine">
                                <Icon name="check" /> You're on it
                              </span>
                            ) : (
                              <button type="button" className="m-rq__want-btn" onClick={() => setRouteSheet({ route: r })} data-haptic="light">
                                <Icon name="plus" /> I want this too
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="m-drive">
                <span className="m-tr__icon">
                  <Icon name="bus" />
                </span>
                <div>
                  <b>Own a van, minibus or car?</b>
                  <p>Sign up as a pass operator. Once we verify you, take seats on requested routes and get paid every week or month.</p>
                </div>
                <Link className="m-btn m-btn--ghost" to="/operators">
                  Become an operator
                </Link>
              </div>
            </section>
          )}

          {!state.loading && show("city") && cityPasses.length > 0 && (
            <section className="m-pt__sec" id="city">
              <div className="m-pt__secHead">
                <h2>City passes</h2>
                <p>For visitors: a driver takes you around town, to the sights and back to your hotel, as often as you like on the days you choose.</p>
              </div>
              <div className="m-pt__grid">
                {cityPasses.map((p) => (
                  <article className="m-pc is-best" key={p.id}>
                    <p className="m-pc__period">City pass</p>
                    <h3>{p.name}</h3>
                    <div className="m-pc__price">
                      <b>{money(p.price)}</b>
                      <span>/ day</span>
                    </div>
                    <ul className="m-pc__list">
                      <li>
                        <Icon name="check" /> {p.rides || "Unlimited rides"}
                      </li>
                      <li>
                        <Icon name="check" /> {p.scope === "City pass" ? "Around town, the sights and your hotel" : "Town, the Falls and the lodges"}
                      </li>
                      <li>
                        <Icon name="check" /> 3 days from {money(p.price * 3)}
                      </li>
                      {p.operator && (
                        <li>
                          <Icon name="shield" /> Run by {p.operator}
                        </li>
                      )}
                    </ul>
                    {p.description && <p className="m-pc__desc">{p.description}</p>}
                    <button type="button" className="m-pc__btn is-primary" onClick={() => open(p)} data-haptic="medium">
                      Choose your days
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          {!state.loading && show("transfer") && transfers.length > 0 && (
            <section className="m-pt__sec" id="transfers">
              <div className="m-pt__secHead">
                <h2>Transfers</h2>
                <p>A driver collects you from the airport, bus station or your hotel and takes you where you're going. Prices are for the whole group.</p>
              </div>
              <div className="m-pt__list">
                {transfers.map((p) => {
                  const [title, vehicle] = String(p.name).split(" · ");
                  const [a, b] = title.split(" ↔ ");
                  const tiered = p.tiers?.length > 0;
                  const airport = p.scope === "Airport";
                  const icon = airport ? "plane" : p.scope === "Bus station" ? "bus" : "car";
                  return (
                    <article className="m-tr" key={p.id}>
                      <div className="m-tr__route">
                        <span className="m-tr__icon">
                          <Icon name={icon} />
                        </span>
                        <div>
                          <h3>
                            {a} <span aria-hidden="true">⇄</span> {b}
                          </h3>
                          <p>{vehicle ? `${vehicle[0].toUpperCase()}${vehicle.slice(1)} · ${p.rides}` : "Car, van or minibus to suit your group"}</p>
                          <ul className="m-tr__perks">
                            <li>
                              <Icon name="check" /> {airport ? "Meet & greet at arrivals" : "Pick-up at your bus stop or hotel"}
                            </li>
                            <li>
                              <Icon name="check" /> Either direction
                            </li>
                            <li>
                              <Icon name="check" /> Luggage included
                            </li>
                          </ul>
                        </div>
                      </div>

                      {tiered ? (
                        <div className="m-tr__tiers">
                          {p.tiers.map((t) => {
                            const on = pax >= t.min && (t.max == null || pax <= t.max);
                            return (
                              <div key={t.min} className={`m-tr__tier${on ? " is-on" : ""}`}>
                                <span>{tierLabel(t)}</span>
                                <b>{money(t.price)}</b>
                                <small>{t.per === "person" ? "per person" : "per trip"}</small>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="m-tr__tiers m-tr__tiers--flat">
                          <div className="m-tr__tier is-on">
                            <span>{p.rides}</span>
                            <b>{money(p.price)}</b>
                            <small>per trip</small>
                          </div>
                        </div>
                      )}

                      <div className="m-tr__buy">
                        {tiered && (
                          <div className="m-tr__pax">
                            <span>People</span>
                            <div className="m-tr__step">
                              <button type="button" aria-label="Fewer people" onClick={() => setPax(Math.max(1, pax - 1))}>
                                −
                              </button>
                              <b>{pax}</b>
                              <button type="button" aria-label="More people" onClick={() => setPax(Math.min(60, pax + 1))}>
                                +
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="m-tr__total">
                          <small>{tiered ? "Total" : "From"}</small>
                          <b>{money(tiered ? tierPrice(p, pax) : p.price)}</b>
                        </div>
                        <button type="button" className="m-tr__btn" onClick={() => open(p)} data-haptic="medium">
                          Book transfer
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!state.loading && show("bus") && busPasses.length > 0 && (
            <section className="m-pt__sec" id="bus">
              <div className="m-pt__secHead">
                <h2>City bus passes</h2>
                <p>Ride commuter buses as often as you like. Your pass lives on your phone.</p>
              </div>
              <div className="m-pt__grid">
                {busPasses.map((p) => {
                  const unit = p.period === "Weekly" ? "week" : p.period === "Termly" ? "term" : "month";
                  return (
                    <article className="m-pc" key={p.id}>
                      <p className="m-pc__period">{p.period} pass</p>
                      <h3>{p.scope}</h3>
                      <div className="m-pc__price">
                        <b>{money(p.price)}</b>
                        <span>/ {unit}</span>
                      </div>
                      <ul className="m-pc__list">
                        <li>
                          <Icon name="check" /> {`${p.rides} rides for 1 ${unit}`}
                        </li>
                        <li>
                          <Icon name="check" /> {p.scope === "One line" ? "One line or route you choose" : `Every commuter route in ${city}`}
                        </li>
                      </ul>
                      {p.description && <p className="m-pc__desc">{p.description}</p>}
                      <button type="button" className="m-pc__btn" onClick={() => open(p)} data-haptic="medium">
                        Get this pass
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!state.loading && tab && tab !== "commute" && !{ city: cityPasses, transfer: transfers, bus: busPasses }[tab].length && (
            <p className="m-pt__empty">Nothing here yet for {city || "this city"}. Try another city.</p>
          )}
        </Container>
      </div>

      <Sheet open={!!routeSheet} onClose={closeRoute} label="Request a route">
        {routeSheet && <RouteForm city={sel?.id} route={routeSheet.route} prefill={routeSheet.prefill} onDone={onRouteSaved} onClose={closeRoute} />}
      </Sheet>

      <RequestSheet
        open={!!pick}
        onClose={close}
        kind="pass"
        title={pick ? (pick.period === "Commute" ? `${pick.from} → ${pick.to}` : pick.name) : ""}
        subtitle={
          pick
            ? pick.period === "Commute"
              ? `Commute pass · ${pick.operator || "verified driver"}`
              : `${pick.period} pass${pick.city ? ` · ${pick.city.split(",")[0]}` : ""}${pick.operator ? ` · ${pick.operator}` : ""}`
            : ""
        }
        facts={pick ? passFacts(pick) : []}
        about={pick?.description || ""}
        terms={pick ? passTerms(pick, estimate) : []}
        lines={sheetLines}
        estimate={estimate}
        details={
          pick
            ? {
                pass_id: pick.id,
                start,
                line,
                ...(pick.period === "Transfer" ? { pax } : {}),
                ...(pick.period === "Daily" ? { end: endDay } : {}),
                ...(pick.period === "Commute" ? { plan } : {}),
              }
            : {}
        }
        note={
          pick && (
            <div className="m-pass__opts">
              {pick.period === "Commute" && (
                <div className="m-in m-in--wide">
                  <span>Pay for</span>
                  <div className="m-seg" role="radiogroup" aria-label="Pay for">
                    <button type="button" role="radio" aria-checked={plan === "week"} className={plan === "week" ? "is-on" : ""} onClick={() => setPlan("week")}>
                      1 week <small>{money(pick.price)}</small>
                    </button>
                    {pick.price_month && (
                      <button type="button" role="radio" aria-checked={plan === "month"} className={plan === "month" ? "is-on" : ""} onClick={() => setPlan("month")}>
                        1 month <small>{money(pick.price_month)}</small>
                      </button>
                    )}
                  </div>
                </div>
              )}
              {pick.period === "Daily" ? (
                <>
                  <div className="m-in m-in--wide">
                    <span>How long are you staying?</span>
                    <div className="m-seg">
                      {[1, 3, 5, 7].map((n) => (
                        <button type="button" key={n} className={dayCount === n ? "is-on" : ""} onClick={() => setDays(n)}>
                          {n} day{n > 1 ? "s" : ""} <small>{money(n * pick.price)}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="m-in m-in--wide">
                    <span>Days you need the pass</span>
                    <DateRange
                      mode="range"
                      start={start}
                      end={endDay}
                      labels={["First day", "Last day"]}
                      onChange={({ start: s, end: e }) => {
                        setStart(s);
                        setEndDay(e || s);
                      }}
                      className="m-dr--boxed"
                    />
                  </div>
                </>
              ) : (
                <div className="m-in">
                  <span>{pick.period === "Transfer" ? "Date" : "Start date"}</span>
                  <DateRange mode="single" start={start} labels={[pick.period === "Transfer" ? "Date" : "Start date"]} onChange={({ start: s }) => setStart(s)} className="m-dr--boxed m-dr--bare" />
                </div>
              )}
              {pick.period === "Transfer" && pick.tiers?.length > 0 && (
                <div className="m-in">
                  <span>People</span>
                  <div className="m-stepper m-stepper--boxed">
                    <button type="button" aria-label="Fewer people" onClick={() => setPax(Math.max(1, pax - 1))}>
                      <Icon name="minus" />
                    </button>
                    <b>
                      {pax} {pax === 1 ? "person" : "people"}
                    </b>
                    <button type="button" aria-label="More people" onClick={() => setPax(Math.min(60, pax + 1))}>
                      <Icon name="plus" />
                    </button>
                  </div>
                </div>
              )}
              <label className="m-in m-in--wide">
                <span>
                  {pick.period === "Commute"
                    ? "Where should the driver pick you up? (street, number and suburb)"
                    : pick.period === "Transfer"
                      ? pick.scope === "Airport"
                        ? "Flight number and time, and your hotel or address"
                        : "Pick-up time and place, and where you're going"
                      : pick.period === "Daily"
                        ? "Where are you staying? (optional)"
                        : `Line or route ${pick.scope === "One line" ? "" : "(optional)"}`}
                </span>
                <input
                  value={line}
                  onChange={(e) => setLine(e.target.value)}
                  placeholder={
                    pick.period === "Commute"
                      ? "e.g. 14 Seke Road, Unit L"
                      : pick.period === "Transfer"
                        ? pick.scope === "Airport"
                          ? "e.g. FN 123 lands 14:30 · Kingdom Hotel"
                          : "e.g. 06:00 from Rainbow Hotel to the bus terminus"
                        : pick.period === "Daily"
                          ? "e.g. Victoria Falls Hotel"
                          : "e.g. Town – Chitungwiza"
                  }
                />
              </label>
            </div>
          )
        }
      />
    </Layout>
  );
};

export default Passes;
