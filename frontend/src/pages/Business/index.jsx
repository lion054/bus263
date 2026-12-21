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

const CREDITS = [
  ["Bob Adams", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:Big_Sky_Coaches_Yutong_coach_(16814572010).jpg"],
  ["Silver Cord", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:African_Bus_Driver_at_Work.jpg"],
  ["Mary Milanzi", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Luxury_Coach.jpg"],
  ["ThusoMotlasuping", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Bus_leaving_the_Bus_bay.jpg"],
  ["ThusoMotlasuping", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Commuter.jpg"],
  ["Sarvesh Lutchmun", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Sarvesh_Lutchmun_-_Bus_Terminal_in_Gaborone,_Botswana.jpg"],
];

const WHO = [
  {
    key: "bus",
    icon: "bus",
    img: "/img/business/coach-road-sm.webp",
    title: "Bus & coach companies",
    lead: "Sell seats online, at your offices and on the bus, all from one system.",
    points: ["Passengers pick seats and pay online", "Counter tickets, agents and a daily cash-up", "Manifests and boarding on a phone", "Payouts to EcoCash or bank"],
    price: "Free to start · plans from $0 a month",
    cta: "Start free",
  },
  {
    key: "cars",
    icon: "car",
    img: "/img/cars/cd-fortuner.webp",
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
    img: "/img/business/shuttle-sm.webp",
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
      "Online bookings across Bus263, paid upfront",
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
      "Invoices, receipts and fiscal receipts",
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
      "Your own company page on Bus263",
      "Customer support from the Bus263 team, 7 days",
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
      "Invoices, receipts and fiscal receipts",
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
      "Your own company page on Bus263",
      "Customer support from the Bus263 team, 7 days",
    ],
  },
];

const CATALOGUES = {
  bus: { label: "Bus companies", title: "Everything a bus operator needs", list: null },
  cars: { label: "Car hire", title: "Everything a car hire company needs", list: CAR_CATALOGUE },
  passes: { label: "Shuttles & passes", title: "Everything a shuttle or transfer operator needs", list: PASS_CATALOGUE },
};

const CATALOGUE = [
  {
    icon: "ticket",
    title: "Sales & bookings",
    items: [
      "Online sales to passengers across Bus263",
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
      "Invoices, receipts and fiscal receipts",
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
      "Customer support from the Bus263 team, 7 days",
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
    items: ["Your own company page on Bus263", "Your logo and brand colours", "A booking website on your own domain", "Booking button for your Facebook & website", "Your own branded passenger app"],
  },
];

const FAQ = [
  ["Do I have to stop selling at my offices?", "No. Keep selling at the rank: your clerks use Bus263 to do it, so every seat is counted once and online buyers never double-book a seat."],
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
    "Yes. Many operators start by using Bus263 at their booking offices and on the bus, then switch on online sales when they're ready. Counter sales are always yours in full.",
  ],
  ["We are already listed on Bus263. What now?", "Ask us for your claim link on WhatsApp. You'll take over your existing routes and buses with nothing to re-type."],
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
      {mode === "signup" && <p className="b-fine">By creating an account you agree to the Bus263 operator terms.</p>}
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
      title="Bus263 for Business · Sell bus seats, hire cars and passes"
      description="Sell online on Bus263: bus companies, car hire firms and shuttle, transfer and commute operators. Customers pay upfront and you get paid to EcoCash or bank. Free to start."
    >
      <div className="b-land">
        {/* ---------- hero ---------- */}
        <section className="bx-hero">
          <picture className="bx-hero__bg">
            <source media="(max-width: 700px)" srcSet="/img/business/coach-road-sm.webp" />
            <img src="/img/business/coach-road.webp" alt="" fetchpriority="high" />
          </picture>
          <Container>
            <div className="bx-hero__grid">
              <div className="bx-hero__copy">
                <span className="bx-pill">
                  <i /> Bus263 for Business · for transport companies
                </span>
                <h1>
                  Sell every seat, car and pass. <em>Paid before you leave.</em>
                </h1>
                <p>
                  Bus companies, car hire firms and shuttle operators sell on Bus263. Customers book and pay upfront with EcoCash, InnBucks or card, and you run your office, your vehicles and your
                  money from one system.
                </p>
                <div className="bx-hero__cta">
                  {signedIn ? (
                    <Link className="m-btn m-btn--lg" to="/business/app">
                      Open my dashboard <Icon name="arrow" className="m-arrow" />
                    </Link>
                  ) : (
                    <button className="m-btn m-btn--lg" onClick={() => start(null)}>
                      Start free <Icon name="arrow" className="m-arrow" />
                    </button>
                  )}
                  <a className="bx-ghost" href="#who">
                    See what you get
                  </a>
                </div>
                <ul className="bx-hero__proof">
                  <li>
                    <Icon name="check" /> Free to start
                  </li>
                  <li>
                    <Icon name="check" /> Customers pay upfront
                  </li>
                  <li>
                    <Icon name="check" /> Payouts to EcoCash or bank
                  </li>
                </ul>
              </div>

              <div className="bx-hero__stage" aria-hidden="true">
                <div className="bx-card bx-dash">
                  <div className="bx-dash__top">
                    <b>Today</b>
                    <span>Mon 21 Dec</span>
                  </div>
                  <div className="bx-dash__kpis">
                    <div>
                      <span>Seats sold</span>
                      <b>312</b>
                    </div>
                    <div>
                      <span>Sales today</span>
                      <b>$4,860</b>
                    </div>
                    <div>
                      <span>Your balance</span>
                      <b className="is-good">$9,214</b>
                    </div>
                  </div>
                  {[
                    ["06:00", "Harare → Bulawayo", 58, 61],
                    ["07:30", "Harare → Mutare", 41, 65],
                    ["09:00", "Bulawayo → Vic Falls", 23, 57],
                  ].map(([t, r, sold, s]) => (
                    <div className="bx-dash__dep" key={t}>
                      <b>{t}</b>
                      <span>{r}</span>
                      <div className="bx-bar">
                        <i style={{ width: `${(sold / s) * 100}%` }} />
                      </div>
                      <em>
                        {sold}/{s}
                      </em>
                    </div>
                  ))}
                </div>
                <div className="bx-card bx-toast bx-toast--pay">
                  <span className="bx-toast__ico">
                    <Icon name="check" />
                  </span>
                  <div>
                    <b>Paid · $26.00</b>
                    <small>EcoCash · 2 seats · Harare → Mutare</small>
                  </div>
                </div>
                <div className="bx-card bx-toast bx-toast--out">
                  <span className="bx-toast__ico">
                    <Icon name="wallet" />
                  </span>
                  <div>
                    <b>Payout sent · $2,140</b>
                    <small>To your EcoCash · Thu 24 Dec</small>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        <section className="bx-logos" aria-label="Operators on Bus263">
          <Container>
            <p>Routes from these operators are already on Bus263</p>
            <div className="bx-logos__row">
              {["cag", "eagle-liner", "interafrica", "road-wolf", "executive-coaches", "swiss-express", "citylink", "extra-city"].map((l) => (
                <img key={l} src={`/operators/${l}.png`} alt={l.replace(/-/g, " ")} loading="lazy" />
              ))}
            </div>
          </Container>
        </section>

        {/* ---------- who ---------- */}
        <section className="bx-who" id="who">
          <Container>
            <div className="bx-head">
              <span className="b-kicker">Who sells on Bus263</span>
              <h2>One platform for every kind of transport business</h2>
              <p className="b-sub">Customers find you on Bus263, book and pay upfront. You get the booking, the customer and the money, and a full system to run the rest.</p>
            </div>
            <div className="bx-who__grid">
              {WHO.map((w) => (
                <article key={w.key} className="bx-who__card">
                  <div className="bx-who__img">
                    <img src={w.img} alt="" loading="lazy" />
                    <span>
                      <Icon name={w.icon} /> {w.title}
                    </span>
                  </div>
                  <div className="bx-who__body">
                    <p>{w.lead}</p>
                    <ul>
                      {w.points.map((x) => (
                        <li key={x}>
                          <Icon name="check" /> {x}
                        </li>
                      ))}
                    </ul>
                    <p className="bx-who__price">{w.price}</p>
                    {w.to ? (
                      <Link className="m-btn m-btn--ghost b-btn-block" to={w.to}>
                        {w.cta} <Icon name="arrow" className="m-arrow" />
                      </Link>
                    ) : (
                      <button className="m-btn b-btn-block" onClick={() => start(null)}>
                        {w.cta} <Icon name="arrow" className="m-arrow" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </Container>
        </section>

        {/* ---------- money flow ---------- */}
        <section className="bx-flow">
          <Container>
            <div className="bx-head">
              <span className="b-kicker">How the money moves</span>
              <h2>Every booking is paid. Every dollar is on record.</h2>
            </div>
            <ol className="bx-flow__steps">
              <li>
                <span className="bx-flow__n">1</span>
                <h3>The customer books and pays</h3>
                <p>On Bus263, at your office or on the bus. EcoCash, OneMoney, InnBucks, Omari, Visa or Mastercard.</p>
                <div className="bx-chips">
                  {["EcoCash", "InnBucks", "OneMoney", "Visa"].map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>
              </li>
              <li>
                <span className="bx-flow__n">2</span>
                <h3>Bus263 confirms it instantly</h3>
                <p>The seat, car or pass is held for them and the ticket goes to their WhatsApp. Nobody else can book it.</p>
                <div className="bx-chips">
                  <span className="is-ok">
                    <Icon name="check" /> Confirmed
                  </span>
                  <span>WhatsApp ticket</span>
                </div>
              </li>
              <li>
                <span className="bx-flow__n">3</span>
                <h3>You get paid</h3>
                <p>Your share lands in your balance the day after travel and is paid to your EcoCash or bank on your payout days.</p>
                <div className="bx-chips">
                  <span className="is-ok">$2,140 paid out</span>
                </div>
              </li>
            </ol>
          </Container>
        </section>

        {/* ---------- product rows ---------- */}
        <section className="bx-rows">
          <Container>
            <div className="bx-row">
              <div className="bx-row__media">
                <img src="/img/business/on-board.webp" alt="Passengers on board a coach" loading="lazy" />
                <div className="bx-card bx-float bx-seatmock" aria-hidden="true">
                  <b>Sell a ticket · 07:30 Harare → Mutare</b>
                  <div className="bx-seats">
                    {Array.from({ length: 24 }).map((_, i) => (
                      <i key={i} className={[2, 3, 7, 8, 9, 13, 18, 19].includes(i) ? "is-sold" : i === 11 || i === 12 ? "is-pick" : ""} />
                    ))}
                  </div>
                  <span className="bx-btn">Sell 2 seats · $24</span>
                </div>
              </div>
              <div className="bx-row__copy">
                <span className="b-kicker">At the booking office</span>
                <h2>Counter tickets in seconds, on the same seat map</h2>
                <p>Clerks sell from any phone or laptop. A seat sold at the rank can't be sold online. Agents in shops sell too, and every clerk closes the day with a cash-up you can check.</p>
                <ul className="bx-ticks">
                  <li>
                    <Icon name="check" /> Live seat maps for every bus layout
                  </li>
                  <li>
                    <Icon name="check" /> Agents with their own logins
                  </li>
                  <li>
                    <Icon name="check" /> Daily cash-up per clerk, short or over shown at once
                  </li>
                </ul>
              </div>
            </div>

            <div className="bx-row is-flip">
              <div className="bx-row__media">
                <img src="/img/business/driver.webp" alt="A bus driver next to his coach" loading="lazy" />
                <div className="bx-card bx-float bx-board" aria-hidden="true">
                  <b>Boarding · 58 of 61</b>
                  {[
                    ["1A", "Tendai M.", true],
                    ["1B", "Rudo K.", true],
                    ["2A", "Farai N.", true],
                    ["2B", "Chipo D.", false],
                  ].map(([seat, n, on]) => (
                    <div key={seat} className={on ? "is-on" : ""}>
                      <em>{seat}</em>
                      <span>{n}</span>
                      <i>{on ? <Icon name="check" /> : null}</i>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bx-row__copy">
                <span className="b-kicker">On the bus</span>
                <h2>The passenger list in your conductor's pocket</h2>
                <p>Every departure has a live manifest with next of kin. Conductors tick people on by name or booking reference and sell empty seats to passengers picked up on the road.</p>
                <ul className="bx-ticks">
                  <li>
                    <Icon name="check" /> Manifests for every departure
                  </li>
                  <li>
                    <Icon name="check" /> Boarding by name or reference
                  </li>
                  <li>
                    <Icon name="check" /> Road sales counted with the rest
                  </li>
                </ul>
              </div>
            </div>

            <div className="bx-row">
              <div className="bx-row__media">
                <img src="/img/business/car-handover.webp" alt="A hire car" loading="lazy" />
                <div className="bx-card bx-float bx-handover" aria-hidden="true">
                  <b>Check-out · Toyota Fortuner</b>
                  <div className="bx-handover__grid">
                    <div>
                      <span>Mileage</span>
                      <strong>84,210 km</strong>
                    </div>
                    <div>
                      <span>Fuel</span>
                      <div className="bx-fuel">
                        <i style={{ width: "100%" }} />
                      </div>
                    </div>
                  </div>
                  <div className="bx-car">
                    <svg viewBox="0 0 120 52" aria-hidden="true">
                      <rect x="6" y="14" width="108" height="26" rx="9" />
                      <rect x="30" y="4" width="56" height="16" rx="6" />
                      <circle cx="30" cy="42" r="7" />
                      <circle cx="90" cy="42" r="7" />
                    </svg>
                    <i style={{ left: "22%", top: "38%" }} />
                    <i style={{ left: "71%", top: "52%" }} />
                  </div>
                  <span className="bx-sign">Signed by J. Moyo · 4 photos</span>
                </div>
              </div>
              <div className="bx-row__copy">
                <span className="b-kicker">Car hire</span>
                <h2>Paid bookings, and handovers with proof</h2>
                <p>
                  Each car is blocked on the dates it is booked, so you are never double-booked. At pick-up you fill in the check-out form with mileage, fuel and photos, and the customer signs on
                  screen. On return the check-in form shows what changed, and charges for kilometres, fuel or damage come off the deposit with the photos as proof.
                </p>
                <ul className="bx-ticks">
                  <li>
                    <Icon name="check" /> Check-out and check-in forms with photos
                  </li>
                  <li>
                    <Icon name="check" /> Digital rental agreement, signed on screen
                  </li>
                  <li>
                    <Icon name="check" /> Deposits held and refunded on record
                  </li>
                </ul>
              </div>
            </div>

            <div className="bx-row is-flip">
              <div className="bx-row__media">
                <img src="/img/business/commuter.webp" alt="A commuter waiting by the road" loading="lazy" />
                <div className="bx-card bx-float bx-pass" aria-hidden="true">
                  <span className="bx-pass__k">Monthly commute pass</span>
                  <b>Chitungwiza → Harare CBD</b>
                  <small>Pick-up 06:15 · home 17:30 · Mon–Fri</small>
                  <div className="bx-pass__foot">
                    <span className="bx-qr">
                      {Array.from({ length: 25 }).map((_, i) => (
                        <i key={i} className={(i * 7) % 3 === 0 || i % 5 === 0 ? "is-on" : ""} />
                      ))}
                    </span>
                    <div>
                      <span className="is-ok">Paid · valid to 20 Jan</span>
                      <small>Seat 4 · Toyota Quantum</small>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bx-row__copy">
                <span className="b-kicker">Shuttles, transfers & commute</span>
                <h2>Sell seats on every run, paid by the week or month</h2>
                <p>Commuters ask for routes and you bid to run them. Visitors buy city passes and airport transfers. Riders pay upfront, get their pass on WhatsApp, and get reminded to renew.</p>
                <ul className="bx-ticks">
                  <li>
                    <Icon name="check" /> Weekly and monthly commute passes
                  </li>
                  <li>
                    <Icon name="check" /> Airport and hotel transfers
                  </li>
                  <li>
                    <Icon name="check" /> Pick-up lists for every run
                  </li>
                </ul>
              </div>
            </div>
          </Container>
        </section>

        {/* ---------- money ---------- */}
        <section className="bx-money">
          <Container>
            <div className="bx-money__grid">
              <div className="bx-money__copy">
                <span className="b-kicker">Money</span>
                <h2>Know where every dollar is, every day</h2>
                <p>Online sales, counter takings, agents, expenses and payouts in one ledger. Statements and exports your accountant can use straight away.</p>
                <ul className="bx-ticks">
                  <li>
                    <Icon name="check" /> Payouts to EcoCash, OneMoney, InnBucks or bank
                  </li>
                  <li>
                    <Icon name="check" /> Invoices, receipts and fiscal receipts
                  </li>
                  <li>
                    <Icon name="check" /> Profit per trip, route, car or vehicle
                  </li>
                  <li>
                    <Icon name="check" /> Excel and QuickBooks exports
                  </li>
                </ul>
              </div>
              <div className="bx-card bx-ledger" aria-hidden="true">
                <div className="bx-ledger__top">
                  <div>
                    <span>Available to pay out</span>
                    <b>$9,214.60</b>
                  </div>
                  <span className="bx-btn">Pay me now</span>
                </div>
                <div className="bx-ledger__bars">
                  {[38, 52, 44, 61, 70, 58, 82, 76, 64, 88, 92, 79, 95, 100].map((h, i) => (
                    <i key={i} style={{ height: `${h}%` }} />
                  ))}
                </div>
                {[
                  ["Online · TBX4Q7 · 2 seats", "+$24.00", ""],
                  ["Counter · Road Port office", "+$312.00", ""],
                  ["Car hire · CAR-86MD2Z", "+$120.00", ""],
                  ["Payout to EcoCash", "−$2,140.00", "is-out"],
                ].map(([l, v, c]) => (
                  <div key={l} className={`bx-ledger__row ${c}`}>
                    <span>{l}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* ---------- catalogue ---------- */}
        <section className="b-catalogue" id="everything">
          <Container>
            <div className="bx-head">
              <span className="b-kicker">Everything included</span>
              <h2>{CATALOGUES[catTab].title}</h2>
              <p className="b-sub">One system for your office, your vehicles and your money. We set it up with you and train your staff.</p>
            </div>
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
          </Container>
        </section>

        {/* ---------- region ---------- */}
        <section className="bx-region">
          <img src="/img/business/terminal.webp" alt="" loading="lazy" />
          <Container>
            <div className="bx-region__in">
              <h2>Need something your company does differently?</h2>
              <p>Special fares, reports for your accountant, connections to systems you already use: our own developers build it for you and set it up, so Bus263 runs the way your company works.</p>
              <div className="bx-hero__cta">
                {wa ? (
                  <a className="m-btn m-btn--lg" href={`https://wa.me/${wa}?text=${encodeURIComponent("Hi Bus263, I'd like to talk about Bus263 for Business.")}`} target="_blank" rel="noreferrer">
                    <WhatsAppGlyph width="16" height="16" /> Talk to our team
                  </a>
                ) : null}
                <button className="bx-ghost" onClick={() => start(null)}>
                  Start free
                </button>
              </div>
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
                      <Icon name="check" /> Online sales on Bus263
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
                <h2>{mode === "signup" ? "Start selling on Bus263" : "Welcome back"}</h2>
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

        <p className="bx-credits">
          Photos from Wikimedia Commons:{" "}
          {CREDITS.map(([who, lic, url], i) => (
            <span key={url}>
              {i ? " · " : ""}
              <a href={url} target="_blank" rel="noreferrer">
                {who}
              </a>{" "}
              ({lic})
            </span>
          ))}
        </p>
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
    <Layout title="Join · Bus263 for Business">
      <div className="b-land">
        <Container>
          <div className="b-join">
            {error && (
              <div className="b-empty">
                <h1>Link not valid</h1>
                <p>{error}</p>
                <Link className="m-btn m-btn--ghost" to="/business">
                  Go to Bus263 for Business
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
                    ? "Your buses and routes are already on Bus263. Set up the owner login to manage fares, sell tickets, see manifests and get paid."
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
