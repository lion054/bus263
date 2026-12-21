import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/Ui/Icon";
import RequestSheet from "../../components/Ui/RequestSheet";
import { addDays, money, prettyDate, ymd } from "../../lib/mobility";

// Same rules as the server (Mobility::routePassPrice): the operator gets the cash value
// (fare × 2 trips × paid days per route); Bus263 adds $1 a pass + the cost of paying the operator.
export const PASS_DAYS = { day: 1, week: 5, month: 22 };
const PERIODS = [
  ["day", "Day", "Today's rides, there and back"],
  ["week", "Week", "Mon–Fri, weekends free"],
  ["month", "Month", "22 working days, weekends free"],
];
export const routePassPrice = (routes, period, feePerPass, coverPct) => {
  const operator = Math.round(routes.reduce((s, r) => s + Number(r.fare) * 2 * PASS_DAYS[period], 0) * 100) / 100;
  const markup = Math.round((Number(feePerPass) + (operator * Number(coverPct)) / 100) * 100) / 100;
  return { operator, markup, total: Math.round((operator + markup) * 100) / 100 };
};
const name = (r) => `${r.from} ⇄ ${r.to}`;
const shares = (a, b) => a.id !== b.id && [a.from, a.to].some((p) => [b.from, b.to].includes(p));

/** Build a route pass: one route, or two that meet (e.g. Kuwadzana ⇄ Town + Town ⇄ Borrowdale). */
const RoutePass = ({ routes, city, feePerPass, coverPct }) => {
  const [first, setFirst] = useState(null);
  const [second, setSecond] = useState(null);
  const [period, setPeriod] = useState("week");
  const [start, setStart] = useState(ymd(addDays(new Date(), 1)));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setFirst(null);
    setSecond(null);
  }, [city]);

  const r1 = routes.find((r) => r.id === Number(first)) || null;
  const r2 = routes.find((r) => r.id === Number(second)) || null;
  const chosen = [r1, r2].filter(Boolean);
  const links = useMemo(() => (r1 ? routes.filter((r) => shares(r1, r)) : []), [r1, routes]);
  const price = chosen.length ? routePassPrice(chosen, period, feePerPass, coverPct) : null;
  const end =
    period === "day" ? start : ymd(period === "week" ? addDays(new Date(`${start}T12:00`), 6) : addDays(new Date(new Date(`${start}T12:00`).setMonth(new Date(`${start}T12:00`).getMonth() + 1)), -1));
  const label = PERIODS.find((p) => p[0] === period)[1];

  return (
    <div className="rp">
      <div className="rp__build">
        <div className="rp__step">
          <span className="rp__n">1</span>
          <label>
            <b>Your route</b>
            <select value={first || ""} onChange={(e) => (setFirst(e.target.value || null), setSecond(null))}>
              <option value="">Choose a route…</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {name(r)} · {money(r.fare)} one way
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={`rp__step${r1 ? "" : " is-off"}`}>
          <span className="rp__n">2</span>
          <label>
            <b>
              Second route <em>optional</em>
            </b>
            <select value={second || ""} onChange={(e) => setSecond(e.target.value || null)} disabled={!r1 || !links.length}>
              <option value="">{r1 && !links.length ? "No connecting routes" : "Just one route"}</option>
              {links.map((r) => (
                <option key={r.id} value={r.id}>
                  + {name(r)} · {money(r.fare)} one way
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="rp__step">
          <span className="rp__n">3</span>
          <div className="rp__periods" role="radiogroup" aria-label="How long">
            {PERIODS.map(([k, l, hint]) => (
              <button key={k} type="button" role="radio" aria-checked={period === k} className={period === k ? "is-on" : ""} onClick={() => setPeriod(k)}>
                <b>{l}</b>
                <small>{hint}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="rp__step">
          <span className="rp__n">4</span>
          <label>
            <b>Starts</b>
            <input type="date" value={start} min={ymd(new Date())} onChange={(e) => setStart(e.target.value)} />
          </label>
        </div>
      </div>

      <aside className="rp__ticket" aria-live="polite">
        {price ? (
          <>
            <p className="rp__kind">
              {label} pass · {city}
            </p>
            <h3>{chosen.map(name).join(" + ")}</h3>
            <p className="rp__dates">{period === "day" ? prettyDate(start) : `${prettyDate(start)} – ${prettyDate(end)}`}</p>
            <ul className="rp__lines">
              <li>
                <span>
                  Rides ({chosen.length > 1 ? "2 routes" : "1 route"} × 2 a day × {PASS_DAYS[period]} day{PASS_DAYS[period] > 1 ? "s" : ""})
                </span>
                <b>{money(price.operator)}</b>
              </li>
              <li>
                <span>Booking fee</span>
                <b>{money(price.markup)}</b>
              </li>
              <li className="rp__total">
                <span>Total</span>
                <b>{money(price.total)}</b>
              </li>
            </ul>
            {period !== "day" && (
              <p className="rp__free">
                <Icon name="check" /> Weekend rides free on {chosen.length > 1 ? "both routes" : "this route"}
              </p>
            )}
            <button type="button" className="m-pc__btn is-primary" onClick={() => setOpen(true)} data-haptic="medium">
              Get this pass
            </button>
            <p className="rp__fine">Unlimited rides on {chosen.length > 1 ? "these routes" : "this route"}. Show the pass on your phone when you board.</p>
          </>
        ) : (
          <div className="rp__empty">
            <Icon name="route" />
            <b>Build your pass</b>
            <p>Pick the route you ride. Change kombis in town? Add the second route and ride both on one pass.</p>
          </div>
        )}
      </aside>

      <RequestSheet
        open={open && !!price}
        onClose={() => setOpen(false)}
        kind="pass"
        title={chosen.map(name).join(" + ")}
        subtitle={`${label} pass · ${city}`}
        facts={[
          ["calendar", period === "day" ? prettyDate(start) : `${prettyDate(start)} – ${prettyDate(end)}`],
          ["route", `Unlimited rides on ${chosen.length > 1 ? "both routes" : "this route"}`],
          ...(period !== "day" ? [["check", "Weekend rides free"]] : []),
        ]}
        lines={
          price
            ? [
                ["Rides", money(price.operator)],
                ["Booking fee", money(price.markup)],
              ]
            : []
        }
        estimate={price?.total || 0}
        details={{ routes: chosen.map((r) => r.id), period, start }}
        terms={["Your pass is personal: show it on your phone, with your ID if asked.", "Passes are not refundable once they start. The booking fee is not refundable."]}
      />
    </div>
  );
};

export default RoutePass;
