import { useEffect, useState } from "react";
import { Link, useHistory, useParams } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import { useSelector } from "react-redux";
import { toWhatsApp } from "../../lib/mobility";
import { haptic } from "../../lib/haptics";
import { biz, bizToken, usd } from "../../lib/business";
import "./business.css";

const Field = ({ label, error, hint, children, wide }) => (
  <label className={`b-field${wide ? " b-field--wide" : ""}${error ? " is-bad" : ""}`}>
    <span>{label}</span>
    {children}
    {error ? <small>{error}</small> : hint ? <em>{hint}</em> : null}
  </label>
);

const FEATURES = [
  ["ticket", "Sell online, everywhere", "Your departures appear in every Bus search, with live seats. Passengers pay by EcoCash, card or InnBucks and get a WhatsApp ticket."],
  ["seat", "Counter tickets in seconds", "Booking clerks sell from a phone or laptop on the same seat map. A seat sold at the rank can't be sold online."],
  ["check", "Manifests & boarding", "Every departure has a live passenger list. Conductors tick people on by name or reference: no more paper."],
  ["bus", "Routes in minutes", "Type your stops and times once. Every stop-to-stop fare is filled in for you, and you can change any of them."],
  ["wallet", "Paid on time", "Online money lands in your balance the day after travel and is paid to your EcoCash or bank on your payout days."],
  ["user", "Your whole team", "Owners, managers, booking clerks and conductors each get their own login and see only what they need."],
];

const WHO = [
  {
    key: "bus",
    icon: "bus",
    title: "Bus & coach companies",
    lead: "Sell seats online, at your offices and on the bus, all from one system.",
    points: ["Passengers pick seats and pay online", "Counter tickets, agents and a daily cash-up", "Manifests and boarding on a phone", "Payouts to EcoCash or bank"],
    price: "Free to start · plans from $0 a month",
    cta: "Start free",
  },
  {
    key: "cars",
    icon: "car",
    title: "Car hire companies",
    lead: "List your cars and take paid bookings. A car booked for some dates is shown as unavailable for them, so you are never double-booked.",
    points: [
      "Customers pay upfront when they book",
      "Each car blocked on the dates it is booked",
      "Check-out and check-in forms with photos",
      "Deposits, invoices, payouts and reports",
      "You get your full rate",
    ],
    price: "Free to list · the customer pays a small booking fee",
    cta: "List your cars",
    to: "/operators?offer=cars",
  },
  {
    key: "passes",
    icon: "pass",
    title: "Shuttles, transfers & commute",
    lead: "Sell airport transfers, city passes and weekly or monthly commute seats.",
    points: [
      "Weekly and monthly passes, paid upfront",
      "Airport and hotel transfers",
      "Commuters ask for routes and you bid to run them",
      "Pick-up lists, invoices, payouts and reports",
      "You get your full price",
    ],
    price: "Free to list · the rider pays a small booking fee",
    cta: "Sell passes and transfers",
    to: "/operators?offer=commute",
  },
];

const CAR_CATALOGUE = [
  {
    icon: "ticket",
    title: "Bookings",
    items: [
      "Online bookings across Bus, paid upfront",
      "Availability calendar for every car: no double bookings",
      "Desk, phone and WhatsApp bookings",
      "Self-drive, chauffeur and one-way hire",
      "Long-term, corporate and tour rentals",
      "Extras: child seats, extra driver, GPS",
      "Promo codes and seasonal rates",
    ],
  },
  {
    icon: "check",
    title: "Check-out & check-in",
    items: [
      "Check-out form at handover: mileage, fuel and photos of every side",
      "Damage diagram with photos, signed by the customer",
      "Driver's licence and ID captured on the phone",
      "Digital rental agreement, signed on screen",
      "Check-in form on return, compared with check-out",
      "Extra kilometres, fuel and late return charged automatically",
      "Damage claims taken from the deposit, with photos as proof",
    ],
  },
  {
    icon: "car",
    title: "Fleet",
    items: [
      "Car register with photos, rates and documents",
      "Service, licence and insurance due-date reminders",
      "Maintenance and repair log per car",
      "Earnings and days booked per car",
      "Tracker (GPS) integration",
      "Several branches and pick-up points",
    ],
  },
  {
    icon: "wallet",
    title: "Money",
    items: [
      "EcoCash, InnBucks, OneMoney & card payments",
      "Deposits held and refunded, all on record",
      "Payouts to your EcoCash or bank account",
      "Invoices and receipts, ZIMRA fiscal receipts",
      "Monthly invoicing for corporate clients",
      "Revenue per car, branch and month",
      "Expenses: service, repairs, insurance and licences",
      "Statements of every booking, fee and payout",
      "Exports for your accountant (Excel, QuickBooks)",
    ],
  },
  {
    icon: "user",
    title: "Customers & team",
    items: [
      "Customer records, repeat renters and a blocked list",
      "Booking confirmations and reminders by WhatsApp",
      "Logins for owners, managers, desk staff and drivers",
      "Reviews and ratings",
      "Your own company page on Bus",
      "Customer support from the Bus team, 7 days",
    ],
  },
];

const PASS_CATALOGUE = [
  {
    icon: "pass",
    title: "Sales",
    items: [
      "Weekly and monthly commute passes, paid upfront",
      "City and day passes for visitors",
      "Airport and hotel transfers, per trip or per person",
      "Route requests from commuters, and you bid to run them",
      "School runs and staff transport contracts",
      "Renewal reminders so riders pay again on time",
    ],
  },
  {
    icon: "bus",
    title: "Operations",
    items: [
      "Pick-up list for every run",
      "Rider check-in by name or pass code",
      "Route, stop and timetable builder",
      "Driver and vehicle assignment",
      "Flight tracking for airport pick-ups",
      "Delay alerts to riders by WhatsApp",
    ],
  },
  {
    icon: "wallet",
    title: "Money",
    items: [
      "EcoCash, InnBucks, OneMoney & card payments",
      "Payouts to your EcoCash or bank account",
      "Monthly invoices for companies and schools",
      "Invoices and receipts, ZIMRA fiscal receipts",
      "Revenue per route, vehicle and month",
      "Expenses: fuel, tolls and repairs",
      "Statements of every sale, fee and payout",
      "Exports for your accountant (Excel, QuickBooks)",
    ],
  },
  {
    icon: "user",
    title: "Riders & team",
    items: [
      "Digital passes on WhatsApp",
      "Rider records and repeat customers",
      "Logins for owners, dispatchers and drivers",
      "Reviews and ratings",
      "Your own company page on Bus",
      "Customer support from the Bus team, 7 days",
    ],
  },
];

const CATALOGUES = {
  bus: { label: "Bus companies", title: "Everything a bus operator needs", list: null },
  cars: { label: "Car hire", title: "Everything a car hire company needs", list: CAR_CATALOGUE },
  passes: { label: "Shuttles & passes", title: "Everything a shuttle or transfer operator needs", list: PASS_CATALOGUE },
};

const PLACES = [
  ["home", "At the booking office", "Clerks sell on any laptop or phone, pick seats on the live seat map, print or WhatsApp the ticket and cash up at the end of the day."],
  ["bus", "On the bus", "Conductors open the passenger list, tick people on by name or reference, and sell empty seats to passengers picked up on the road."],
  ["phone", "In your pocket", "See seats sold, money taken and every departure live from anywhere. Payouts and statements are one tap away."],
];

const CATALOGUE = [
  {
    icon: "ticket",
    title: "Sales & bookings",
    items: [
      "Online sales to passengers across Bus",
      "Booking office ticketing (point of sale)",
      "On-the-road ticket sales by conductors",
      "Agents & resellers with their own commission",
      "WhatsApp and phone bookings",
      "Live seat maps for every bus layout",
      "Return, group and school bookings",
      "Promo codes and discounts",
      "Private hire & charter quotes",
    ],
  },
  {
    icon: "bus",
    title: "Operations",
    items: [
      "Route, timetable and stop builder",
      "Stop-to-stop fares filled in for you",
      "Passenger manifests for every departure",
      "Boarding by name or booking reference",
      "Fleet register and seat layouts",
      "Driver and crew assignment",
      "Delay & cancellation alerts to passengers",
      "Luggage and excess baggage charges",
      "Parcels & courier on your buses",
    ],
  },
  {
    icon: "wallet",
    title: "Money",
    items: [
      "EcoCash, InnBucks, OneMoney & card payments",
      "Payouts to your EcoCash or bank account",
      "Daily cash-up per booking clerk",
      "Sales by route, bus, day and clerk",
      "Clear statement of every fee and payout",
      "Expenses: fuel, tolls and repairs",
      "Profit per trip, route and bus",
      "Invoices and receipts, ZIMRA fiscal receipts",
      "Exports for your accountant (Excel, QuickBooks)",
      "Refunds and cancellations handled",
    ],
  },
  {
    icon: "user",
    title: "Passengers",
    items: [
      "Tickets by WhatsApp and email",
      "Departure reminders",
      "Next of kin on every ticket",
      "Passenger database & repeat travellers",
      "Reviews and ratings",
      "Customer support from the Bus team, 7 days",
    ],
  },
  {
    icon: "shield",
    title: "Team & control",
    items: [
      "Logins for owners, managers, clerks and conductors",
      "Each role sees only what it needs",
      "Sales per clerk and per office",
      "Several branches and booking offices",
      "Switch off a login instantly",
    ],
  },
  {
    icon: "flag",
    title: "Your brand",
    items: ["Your own company page on Bus", "Your logo and brand colours", "A booking website on your own domain", "Booking button for your Facebook & website", "Your own branded passenger app"],
  },
];

const FAQ = [
  ["Do I have to stop selling at my offices?", "No. Keep selling at the rank: your clerks use Bus to do it, so every seat is counted once and online buyers never double-book a seat."],
  [
    "When do I get my money?",
    "Your share of every online ticket is available the day after the bus travels. We pay it out on your plan's payout days, by EcoCash, OneMoney, InnBucks or bank transfer. You see every dollar in your ledger.",
  ],
  [
    "Do you take commission on our tickets?",
    "A small share of online fares only: 2% on Starter (you keep 98%) and 1% on Growth (you keep 99%). On Fleet you keep 100% of every fare. Tickets sold at your offices and by your agents are never charged.",
  ],
  ["How is the monthly fee paid?", "It comes out of your online sales balance, so most operators never pay a bill. If sales are too low to cover it, you can pay the balance from your dashboard."],
  ["Can I change plans?", "Any time. Upgrades start straight away and you only pay for the days left in the month. Paid plans start with a 30-day free trial."],
  [
    "Can we use it without selling online?",
    "Yes. Many operators start by using Bus at their booking offices and on the bus, then switch on online sales when they're ready. Counter sales are always yours in full.",
  ],
  ["We are already listed on Bus. What now?", "Ask us for your claim link on WhatsApp. You'll take over your existing routes and buses with nothing to re-type."],
];

const Auth = ({ plans, mode, setMode, plan, setPlan }) => {
  const history = useHistory();
  const [f, setF] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      if (mode === "signup") await biz.signup({ ...f, plan });
      else await biz.login({ phone: f.phone, password: f.password });
      haptic("success");
      history.push("/business/app");
    } catch (err) {
      haptic("error");
      setErrors({ ...err.errors, _: err.message });
    } finally {
      setBusy(false);
    }
  };
  const chosen = plans.find((p) => p.code === plan);
  return (
    <form className="b-auth" onSubmit={submit} noValidate>
      <div className="b-seg" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "is-on" : ""} onClick={() => setMode("signup")}>
          Create account
        </button>
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-on" : ""} onClick={() => setMode("login")}>
          Sign in
        </button>
      </div>
      {mode === "signup" && (
        <>
          <div className="b-planpick">
            {plans.map((p) => (
              <button type="button" key={p.code} className={plan === p.code ? "is-on" : ""} onClick={() => setPlan(p.code)}>
                <b>{p.name}</b>
                <span>{Number(p.monthly_fee) ? `${usd(p.monthly_fee)}/month` : "Free"}</span>
              </button>
            ))}
          </div>
          {chosen && Number(chosen.monthly_fee) > 0 && <p className="b-note">30 days free, then {usd(chosen.monthly_fee)} a month from your sales. Cancel or switch any time.</p>}
          <div className="b-grid2">
            <Field label="Company name" error={errors.company} wide>
              <input value={f.company || ""} onChange={set("company")} placeholder="e.g. Zambezi Express" autoComplete="organization" />
            </Field>
            <Field label="Your name" error={errors.name}>
              <input value={f.name || ""} onChange={set("name")} autoComplete="name" />
            </Field>
            <Field label="Operator permit no." hint="Optional now; we check it before you go live">
              <input value={f.permit_number || ""} onChange={set("permit_number")} />
            </Field>
            <Field label="Phone (your login)" error={errors.phone}>
              <input value={f.phone || ""} onChange={set("phone")} inputMode="tel" placeholder="+263 77 …" autoComplete="tel" />
            </Field>
            <Field label="Email" error={errors.email}>
              <input value={f.email || ""} onChange={set("email")} inputMode="email" autoComplete="email" />
            </Field>
            <Field label="Password" error={errors.password} wide>
              <input type="password" value={f.password || ""} onChange={set("password")} autoComplete="new-password" placeholder="At least 8 characters" />
            </Field>
          </div>
          <input className="b-hp" tabIndex={-1} autoComplete="off" value={f.website || ""} onChange={set("website")} aria-hidden="true" />
        </>
      )}
      {mode === "login" && (
        <div className="b-grid2">
          <Field label="Phone" error={errors.phone} wide>
            <input value={f.phone || ""} onChange={set("phone")} inputMode="tel" autoComplete="tel" />
          </Field>
          <Field label="Password" error={errors.password} wide>
            <input type="password" value={f.password || ""} onChange={set("password")} autoComplete="current-password" />
          </Field>
        </div>
      )}
      {errors._ && <div className="b-alert">{errors._}</div>}
      <button className="m-btn b-btn-block" disabled={busy}>
        {busy ? "Please wait…" : mode === "signup" ? "Create my account" : "Sign in"}
        {!busy && <Icon name="arrow" className="m-arrow" />}
      </button>
      {mode === "signup" && <p className="b-fine">By creating an account you agree to the Bus operator terms.</p>}
    </form>
  );
};

export default function Business() {
  const [plans, setPlans] = useState([]);
  const [mode, setMode] = useState("signup");
  const [plan, setPlan] = useState("starter");
  const [open, setOpen] = useState(0);
  const signedIn = !!bizToken();
  const contact = useSelector((st) => st.busLists?.contactInfoData);
  const wa = toWhatsApp(contact?.contact);
  useEffect(() => {
    biz
      .plans()
      .then(setPlans)
      .catch(() => {});
  }, []);
  const [catTab, setCatTab] = useState("bus");
  const start = (code, m = "signup") => {
    if (code) setPlan(code);
    setMode(m);
    document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <Layout
      title="Bus for Business · Sell bus seats, hire cars and passes"
      description="Sell online on Bus: bus companies, car hire firms and shuttle, transfer and commute operators. Customers pay upfront and you get paid to EcoCash or bank. Free to start."
    >
      <div className="b-land">
        <section className="b-hero">
          <Container>
            <div className="b-hero__grid">
              <div className="b-hero__copy">
                <span className="b-kicker">Bus for Business</span>
                <h1>
                  Sell every seat.
                  <br />
                  Get paid on time.
                </h1>
                <p>
                  For bus companies, car hire firms and shuttle operators. Customers find you on Bus and pay upfront, so every booking is confirmed and paid. Bus companies also get a complete system
                  for the office and the bus. Get paid to your EcoCash or bank.
                </p>
                <div className="b-hero__cta">
                  {signedIn ? (
                    <Link className="m-btn" to="/business/app">
                      Open my dashboard <Icon name="arrow" className="m-arrow" />
                    </Link>
                  ) : (
                    <button className="m-btn" onClick={() => start(null)}>
                      Start free <Icon name="arrow" className="m-arrow" />
                    </button>
                  )}
                  <button className="m-btn m-btn--ghost" onClick={() => start(null, "login")}>
                    Sign in
                  </button>
                </div>
                <ul className="b-hero__proof">
                  <li>
                    <Icon name="check" /> Keep up to 100% of every fare
                  </li>
                  <li>
                    <Icon name="check" /> Payouts from next day
                  </li>
                  <li>
                    <Icon name="check" /> Set up in 15 minutes
                  </li>
                </ul>
              </div>
              <div className="b-hero__mock" aria-hidden="true">
                <div className="b-mock">
                  <div className="b-mock__bar">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="b-mock__kpis">
                    <div>
                      <span>Sold today</span>
                      <b>312 seats</b>
                    </div>
                    <div>
                      <span>Money today</span>
                      <b>$4,860</b>
                    </div>
                    <div>
                      <span>Available</span>
                      <b className="is-good">$9,214</b>
                    </div>
                  </div>
                  {[
                    ["06:00", "Harare → Bulawayo", 61, 58],
                    ["07:30", "Harare → Mutare", 65, 41],
                    ["09:00", "Bulawayo → Vic Falls", 57, 23],
                  ].map(([t, r, s, sold]) => (
                    <div className="b-mock__dep" key={t}>
                      <b>{t}</b>
                      <span>{r}</span>
                      <div className="b-load">
                        <i style={{ width: `${(sold / s) * 100}%` }} />
                      </div>
                      <em>
                        {sold}/{s}
                      </em>
                    </div>
                  ))}
                </div>
                <div className="b-mock__toast">
                  <Icon name="wallet" /> Payout sent · $2,140 to EcoCash
                </div>
              </div>
            </div>
          </Container>
        </section>

        <section className="b-who" id="who">
          <Container>
            <h2>Who sells on Bus</h2>
            <p className="b-sub">Customers book and pay on Bus. You get the booking, the customer and the money.</p>
            <div className="b-who__grid">
              {WHO.map((w) => (
                <article key={w.key} className="b-who__card">
                  <span className="b-ico">
                    <Icon name={w.icon} />
                  </span>
                  <h3>{w.title}</h3>
                  <p>{w.lead}</p>
                  <ul>
                    {w.points.map((x) => (
                      <li key={x}>
                        <Icon name="check" /> {x}
                      </li>
                    ))}
                  </ul>
                  <p className="b-who__price">{w.price}</p>
                  {w.to ? (
                    <Link className="m-btn m-btn--ghost" to={w.to}>
                      {w.cta} <Icon name="arrow" className="m-arrow" />
                    </Link>
                  ) : (
                    <button className="m-btn" onClick={() => start(null)}>
                      {w.cta} <Icon name="arrow" className="m-arrow" />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </Container>
        </section>

        <section className="b-steps">
          <Container>
            <ol>
              <li>
                <b>1</b>
                <h3>Create your account</h3>
                <p>Company name, phone and a password. Add your buses by number plate and seat layout.</p>
              </li>
              <li>
                <b>2</b>
                <h3>Add your routes</h3>
                <p>Stops, times and a full fare. Departure days and which bus runs each one.</p>
              </li>
              <li>
                <b>3</b>
                <h3>Go live & get paid</h3>
                <p>We check your operator permit, switch you on, and passengers start booking.</p>
              </li>
            </ol>
          </Container>
        </section>

        <section className="b-features">
          <Container>
            <h2>Everything a coach company runs on</h2>
            <div className="b-features__grid">
              {FEATURES.map(([icon, h, p]) => (
                <article key={h}>
                  <span className="b-ico">
                    <Icon name={icon} />
                  </span>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </article>
              ))}
            </div>
          </Container>
        </section>

        <section className="b-places">
          <Container>
            <span className="b-kicker">One system, everywhere you work</span>
            <h2>Run your whole bus company on Bus</h2>
            <p className="b-sub">Not just online booking. Your offices, your conductors and you all work from the same live system, so every seat is counted once and every dollar is accounted for.</p>
            <div className="b-places__grid">
              {PLACES.map(([icon, h, p]) => (
                <article key={h}>
                  <span className="b-ico b-ico--lg">
                    <Icon name={icon} />
                  </span>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </article>
              ))}
            </div>
          </Container>
        </section>

        <section className="b-catalogue">
          <Container>
            <h2>{CATALOGUES[catTab].title}</h2>
            <p className="b-sub">One system for your office, your vehicles and your money. We set it up with you and train your staff.</p>
            <div className="b-cattabs" role="tablist" aria-label="Type of business">
              {Object.entries(CATALOGUES).map(([k, c]) => (
                <button key={k} type="button" role="tab" aria-selected={catTab === k} className={catTab === k ? "is-on" : ""} onClick={() => setCatTab(k)}>
                  {c.label}
                </button>
              ))}
            </div>
            <div className="b-catalogue__grid">
              {(CATALOGUES[catTab].list || CATALOGUE).map((c) => (
                <article key={c.title}>
                  <header>
                    <span className="b-ico">
                      <Icon name={c.icon} />
                    </span>
                    <h3>{c.title}</h3>
                  </header>
                  <ul>
                    {c.items.map((i) => (
                      <li key={i}>
                        <Icon name="check" /> {i}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <div className="b-custom">
              <div>
                <h3>Need something your company does differently?</h3>
                <p>
                  Tell us. Our own developers build it for you and set it up: special fares, reports for your accountant, connections to systems you already use, or anything else your operation runs
                  on.
                </p>
              </div>
              {wa ? (
                <a
                  className="m-btn"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent("Hi Bus, I run a bus company and would like to talk about Bus for Business.")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <WhatsAppGlyph width="16" height="16" /> Talk to our team
                </a>
              ) : (
                <button className="m-btn" onClick={() => start(null)}>
                  Talk to our team
                </button>
              )}
            </div>
          </Container>
        </section>

        <section className="b-pricing" id="pricing">
          <Container>
            <h2>Simple pricing that grows with you</h2>
            <p className="b-sub">Start free and keep 98% of every online fare, keep 99% on Growth, or 100% on Fleet. Counter and agent sales are always yours in full.</p>
            <div className="b-plans">
              {plans.map((p) => (
                <article key={p.code} className={`b-plan${p.code === "growth" ? " is-pop" : ""}`}>
                  {p.code === "growth" && <span className="b-plan__pop">Most popular</span>}
                  <h3>{p.name}</h3>
                  <p className="b-plan__tag">{p.tagline}</p>
                  <div className="b-plan__price">
                    <b>{Number(p.monthly_fee) ? usd(p.monthly_fee) : "$0"}</b>
                    <span>/ month</span>
                  </div>
                  <div className="b-plan__comm">
                    <b>{100 - Number(p.commission_pct || 0)}%</b> of every online fare is yours
                  </div>
                  <ul>
                    <li>
                      <Icon name="check" /> Online sales on Bus
                    </li>
                    <li>
                      <Icon name="check" /> Counter tickets, manifests & boarding
                    </li>
                    <li>
                      <Icon name="check" /> {p.staff_limit >= 999 ? "Unlimited" : p.staff_limit} staff logins
                    </li>
                    <li>
                      <Icon name="check" /> Payouts {p.payout_days.length >= 5 ? "every weekday" : p.payout_days.length === 2 ? "twice a week" : "weekly"}
                    </li>
                    {p.branding && (
                      <li>
                        <Icon name="check" /> Your brand colours & logo on your page
                      </li>
                    )}
                    {p.priority && (
                      <li>
                        <Icon name="check" /> Top of search & priority support
                      </li>
                    )}
                  </ul>
                  <button className={`m-btn${p.code === "growth" ? "" : " m-btn--ghost"} b-btn-block`} onClick={() => start(p.code)}>
                    {Number(p.monthly_fee) ? "Try free for 30 days" : "Start free"}
                  </button>
                </article>
              ))}
            </div>
          </Container>
        </section>

        <section className="b-start" id="start">
          <Container>
            <div className="b-start__grid">
              <div>
                <h2>{mode === "signup" ? "Start selling on Bus" : "Welcome back"}</h2>
                <p>
                  {mode === "signup"
                    ? "Your account is ready straight away. Add buses and routes now; we'll call to check your permit and then switch you on."
                    : "Sign in with the phone number and password you registered."}
                </p>
                <div className="b-faq">
                  {FAQ.map(([qq, a], i) => (
                    <div key={qq} className={`b-faq__item${open === i ? " is-open" : ""}`}>
                      <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                        {qq}
                        <Icon name={open === i ? "minus" : "plus"} />
                      </button>
                      {open === i && <p>{a}</p>}
                    </div>
                  ))}
                </div>
              </div>
              <Auth plans={plans} mode={mode} setMode={setMode} plan={plan} setPlan={setPlan} />
            </div>
          </Container>
        </section>
      </div>
    </Layout>
  );
}

/** /business/join/:token — claim an existing company or accept a staff invite. */
export function BusinessJoin() {
  const { token } = useParams();
  const history = useHistory();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    biz
      .invite(token)
      .then(setInfo)
      .catch((e) => setError(e.message));
  }, [token]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await biz.accept(token, f);
      haptic("success");
      history.push("/business/app");
    } catch (err) {
      setErrors({ ...err.errors, _: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Layout title="Join · Bus for Business">
      <div className="b-land">
        <Container>
          <div className="b-join">
            {error && (
              <div className="b-empty">
                <h1>Link not valid</h1>
                <p>{error}</p>
                <Link className="m-btn m-btn--ghost" to="/business">
                  Go to Bus for Business
                </Link>
              </div>
            )}
            {!error && !info && <div className="b-skel" style={{ height: 320 }} />}
            {info && (
              <form className="b-auth" onSubmit={submit} noValidate>
                {info.logo && <img className="b-join__logo" src={info.logo} alt="" />}
                <span className="b-kicker">{info.type === "claim" ? "Take control of your company" : `You're invited as ${info.role}`}</span>
                <h1 className="b-join__h">{info.company}</h1>
                <p className="b-note">
                  {info.type === "claim"
                    ? "Your buses and routes are already on Bus. Set up the owner login to manage fares, sell tickets, see manifests and get paid."
                    : `Hi ${info.name ? info.name.split(" ")[0] : ""}, set a password to start. You'll sign in with ${info.phone}.`}
                </p>
                <div className="b-grid2">
                  {info.type === "claim" && (
                    <>
                      <Field label="Your name" error={errors.name} wide>
                        <input value={f.name || ""} onChange={set("name")} autoComplete="name" />
                      </Field>
                      <Field label="Phone (your login)" error={errors.phone}>
                        <input value={f.phone || ""} onChange={set("phone")} inputMode="tel" autoComplete="tel" />
                      </Field>
                      <Field label="Email" error={errors.email}>
                        <input value={f.email || ""} onChange={set("email")} inputMode="email" autoComplete="email" />
                      </Field>
                    </>
                  )}
                  <Field label="Choose a password" error={errors.password} wide>
                    <input type="password" value={f.password || ""} onChange={set("password")} autoComplete="new-password" placeholder="At least 8 characters" />
                  </Field>
                </div>
                {errors._ && <div className="b-alert">{errors._}</div>}
                <button className="m-btn b-btn-block" disabled={busy}>
                  {busy ? "Please wait…" : "Continue"} <Icon name="arrow" className="m-arrow" />
                </button>
              </form>
            )}
          </div>
        </Container>
      </div>
    </Layout>
  );
}
