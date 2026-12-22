import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import Portal from "../../components/Ui/Portal";
import { haptic } from "../../lib/haptics";
import {
  dayText,
  money,
  operatorBooking,
  operatorLogin,
  operatorLogout,
  operatorMe,
  operatorSaveCar,
  operatorSavePass,
  operatorSaveProfile,
  operatorSignup,
  operatorToken,
  prettyDate,
  timeWindow,
  toWhatsApp,
} from "../../lib/mobility";

const WEEK = [1, 2, 3, 4, 5, 6, 7];
const DAY_SHORT = ["", "M", "T", "W", "T", "F", "S", "S"];
const DAY_NAME = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const Field = ({ label, error, wide, children }) => (
  <label className={`m-in${wide ? " m-in--wide" : ""}${error ? " is-bad" : ""}`}>
    <span>{label}</span>
    {children}
    {error && <small>{error}</small>}
  </label>
);

const useLocations = () => {
  const [list, setList] = useState([]);
  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`)
      .then((r) => r.json())
      .then((j) => setList((Array.isArray(j.data) ? j.data : []).map((l) => ({ id: String(l.id), name: l.name })).sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {});
  }, []);
  return list;
};

/** Sign up (pending until verified) or sign in. */
const Auth = ({ onIn }) => {
  const locations = useLocations();
  const [mode, setMode] = useState("signup");
  // /operators?offer=cars|city|commute pre-ticks what the partner offers (links from /business)
  const offer = new URLSearchParams(window.location.search).get("offer");
  const [f, setF] = useState({ services: [{ cars: "cars", city: "city" }[offer] || "commute"], seats: 14 });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggle = (s) =>
    setF((x) => ({
      ...x,
      services: x.services.includes(s) ? x.services.filter((y) => y !== s) : [...x.services, s],
    }));
  const drives = f.services.includes("commute") || f.services.includes("city");

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      const d = mode === "signup" ? await operatorSignup({ ...f, seats: Number(f.seats) }) : await operatorLogin({ phone: f.phone, password: f.password });
      haptic("success");
      onIn(d);
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="m-pop__auth">
      <div className="m-pop__pitch">
        <p className="m-pt__kicker">For drivers, transport operators and car hire companies</p>
        <h1>Sell on Bus263. Customers pay online, you get paid out.</h1>
        <p>
          List commute routes, city passes for visitors or your hire cars. Customers book and pay by EcoCash, OneMoney, InnBucks, Omari or card, and every booking lands in your dashboard already paid.
        </p>
        <ul>
          <li>
            <Icon name="check" /> No chasing payments: a booking only reaches you once it's paid
          </li>
          <li>
            <Icon name="check" /> See the routes people are asking for, and how many riders are waiting
          </li>
          <li>
            <Icon name="check" /> Hire cars: set your rates and how many you have; we stop double bookings
          </li>
          <li>
            <Icon name="wallet" /> Your share is paid to EcoCash or your bank after each trip or rental
          </li>
          <li>
            <Icon name="shield" /> We verify every partner (ID, licence, vehicles) before listings go live
          </li>
        </ul>
      </div>
      <form className="m-pop__card" onSubmit={submit} noValidate>
        <div className="m-pop__tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "is-on" : ""} onClick={() => setMode("signup")}>
            Sign up
          </button>
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-on" : ""} onClick={() => setMode("login")}>
            Sign in
          </button>
        </div>
        <div className="m-pass__opts">
          {mode === "signup" && (
            <>
              <Field label="Business name, or your own name" error={errors.name} wide>
                <input value={f.name || ""} onChange={set("name")} placeholder="e.g. Moyo Commuter Runs" />
              </Field>
              <Field label="Contact person" error={errors.contact_name}>
                <input value={f.contact_name || ""} onChange={set("contact_name")} autoComplete="name" />
              </Field>
            </>
          )}
          <Field label="Phone (WhatsApp)" error={errors.phone}>
            <input value={f.phone || ""} onChange={set("phone")} autoComplete="tel" inputMode="tel" placeholder="+263 77 123 4567" />
          </Field>
          {mode === "signup" && (
            <>
              <Field label="Email (optional)" error={errors.email}>
                <input value={f.email || ""} onChange={set("email")} type="email" autoComplete="email" />
              </Field>
              <Field label="City you work in" error={errors.city}>
                <select value={f.city || ""} onChange={set("city")}>
                  <option value="">Choose…</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="National ID or passport number" error={errors.id_number}>
                <input value={f.id_number || ""} onChange={set("id_number")} />
              </Field>
              <div className={`m-in m-in--wide${errors.services ? " is-bad" : ""}`}>
                <span>What will you sell?</span>
                <div className="m-pop__checks">
                  <label>
                    <input type="checkbox" checked={f.services.includes("commute")} onChange={() => toggle("commute")} /> Commute passes (home ↔ work)
                  </label>
                  <label>
                    <input type="checkbox" checked={f.services.includes("city")} onChange={() => toggle("city")} /> City passes for visitors
                  </label>
                  <label>
                    <input type="checkbox" checked={f.services.includes("cars")} onChange={() => toggle("cars")} /> Hire cars
                  </label>
                </div>
                {errors.services && <small>{errors.services}</small>}
              </div>
              {drives && (
                <>
                  <Field label="Driver's licence number" error={errors.licence_number}>
                    <input value={f.licence_number || ""} onChange={set("licence_number")} />
                  </Field>
                  <Field label="Vehicle you drive" error={errors.vehicle}>
                    <input value={f.vehicle || ""} onChange={set("vehicle")} placeholder="e.g. Toyota Quantum" />
                  </Field>
                  <Field label="Number plate" error={errors.vehicle_reg}>
                    <input value={f.vehicle_reg || ""} onChange={set("vehicle_reg")} placeholder="e.g. AEB 1234" />
                  </Field>
                  <Field label="Passenger seats" error={errors.seats}>
                    <input value={f.seats} onChange={set("seats")} type="number" min="1" max="70" inputMode="numeric" />
                  </Field>
                </>
              )}
            </>
          )}
          <Field label={mode === "signup" ? "Choose a password (8+ characters)" : "Password"} error={errors.password} wide={mode !== "signup"}>
            <input value={f.password || ""} onChange={set("password")} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          </Field>
          <input className="m-hp" tabIndex={-1} autoComplete="off" value={f.website || ""} onChange={set("website")} aria-hidden="true" />
        </div>
        {errors._ && <p className="m-sheet__err">{errors._}</p>}
        <button className="m-btn m-btn--block m-btn--lg m-rf__btn" disabled={busy} data-haptic="medium">
          {busy ? "Please wait…" : mode === "signup" ? "Create my partner account" : "Sign in"}
        </button>
        {mode === "signup" && <p className="m-sheet__fine">We call you to check your documents and vehicles, usually within a working day. You can set up your listings in the meantime.</p>}
      </form>
    </div>
  );
};

const initials = (s) =>
  String(s || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Bid on a route request, add an own route, or a city pass; also edits. */
const PassForm = ({ me, start, onSaved, onClose }) => {
  const editing = start.pass;
  const route = start.route;
  const city = start.type === "city";
  const [f, setF] = useState(() =>
    city
      ? {
          name: editing?.name || `${me.operator.city.split(",")[0]} city pass`,
          price_day: editing?.price || "",
          description: editing?.description || "",
        }
      : {
          from: editing?.from || route?.from || "",
          to: editing?.to || route?.to || "",
          depart_time: editing?.depart_time || route?.depart_window?.from || route?.depart_time || "06:30",
          return_time: editing?.return_time || route?.return_window?.to || route?.return_time || "17:00",
          weekdays: editing?.weekdays || route?.weekdays || [1, 2, 3, 4, 5],
          seats: editing?.seats || Math.max(1, Math.min(me.operator.seats, route?.open || me.operator.seats)),
          price_week: editing?.price || route?.bids?.[0]?.price || "",
          price_month: editing?.price_month || "",
          description: editing?.description || "",
        },
  );
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggleDay = (d) =>
    setF((x) => ({
      ...x,
      weekdays: x.weekdays.includes(d) ? x.weekdays.filter((y) => y !== d) : [...x.weekdays, d].sort(),
    }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      await operatorSavePass(
        {
          type: city ? "city" : "commute",
          ...(route ? { route_request_id: route.id } : {}),
          ...f,
        },
        editing?.id,
      );
      haptic("success");
      onSaved();
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
    } finally {
      setBusy(false);
    }
  };
  const weekly = Number(f.seats || 0) * Number(f.price_week || 0);

  return (
    <form onSubmit={submit} noValidate>
      <p className="m-kicker">{editing ? "Edit pass" : route ? "Take seats on this route" : city ? "New city pass" : "New commute route"}</p>
      <h3 className="m-sheet__title">{city ? "City pass for visitors" : route ? `${route.from} → ${route.to}` : "Your own route"}</h3>
      {route && (
        <div className="m-od__brief">
          <div>
            <small>Riders need pick-up</small>
            <b>{timeWindow(route.depart_window, route.depart_time)}</b>
          </div>
          <div>
            <small>Home time</small>
            <b>{timeWindow(route.return_window, "—")}</b>
          </div>
          <div>
            <small>Waiting</small>
            <b>
              {route.open} of {route.wanted}
            </b>
          </div>
          {route.pickup_areas?.length > 0 && <p>Pick-ups: {route.pickup_areas.join(" · ")}</p>}
        </div>
      )}
      <div className="m-pass__opts">
        {city ? (
          <>
            <Field label="Name customers see" error={errors.name} wide>
              <input value={f.name} onChange={set("name")} />
            </Field>
            <Field label="Price per day (USD)" error={errors.price_day}>
              <input value={f.price_day} onChange={set("price_day")} type="number" min="1" step="0.5" inputMode="decimal" />
            </Field>
            <Field label="A 3-day pass costs">
              <input value={f.price_day ? money(3 * f.price_day) : "—"} readOnly tabIndex={-1} />
            </Field>
            <Field label="What's included (places, hours, waiting time)" error={errors.description} wide>
              <textarea
                value={f.description}
                onChange={set("description")}
                placeholder="e.g. 07:00–22:00 rides around town, the Falls rainforest, the Big Tree and your lodge. Call or WhatsApp for a pick-up."
              />
            </Field>
          </>
        ) : (
          <>
            {!route && (
              <>
                <Field label="Pick-up area" error={errors.from}>
                  <input value={f.from} onChange={set("from")} placeholder="e.g. Chitungwiza" />
                </Field>
                <Field label="Drop-off" error={errors.to}>
                  <input value={f.to} onChange={set("to")} placeholder="e.g. Town CBD" />
                </Field>
              </>
            )}
            <Field label="First pick-up" error={errors.depart_time}>
              <input type="time" value={f.depart_time} onChange={set("depart_time")} />
            </Field>
            <Field label="Leaves for home" error={errors.return_time}>
              <input type="time" value={f.return_time} onChange={set("return_time")} />
            </Field>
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
            <Field label={`Seats (max ${me.operator.seats})`} error={errors.seats}>
              <input value={f.seats} onChange={set("seats")} type="number" min="1" max={me.operator.seats} inputMode="numeric" />
            </Field>
            <Field label="Price per rider per week ($)" error={errors.price_week}>
              <input value={f.price_week} onChange={set("price_week")} type="number" min="1" step="0.5" inputMode="decimal" />
            </Field>
            <Field label="Price per month ($, optional)" error={errors.price_month} wide>
              <input
                value={f.price_month}
                onChange={set("price_month")}
                type="number"
                min="1"
                step="0.5"
                inputMode="decimal"
                placeholder={f.price_week ? `Most drivers charge about ${money(Math.round(f.price_week * 3.6))}` : ""}
              />
            </Field>
            <Field label="Notes for riders (optional)" error={errors.description} wide>
              <textarea value={f.description} onChange={set("description")} placeholder="e.g. Air-conditioned. I wait 3 minutes at each pick-up." />
            </Field>
            {weekly > 0 && (
              <div className="m-od__earn m-in--wide">
                <span>When all {f.seats} seats are booked</span>
                <b>{money(weekly)} / week</b>
                <small>≈ {money(Math.round(weekly * 4.33))} a month</small>
              </div>
            )}
          </>
        )}
      </div>
      {errors._ && <p className="m-sheet__err">{errors._}</p>}
      <div className="m-sheet__actions">
        <button type="button" className="m-btn m-btn--ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="m-btn" disabled={busy} data-haptic="medium">
          {busy ? "Saving…" : editing ? "Save changes" : route ? `Take ${f.seats || ""} seats` : "Publish pass"}
        </button>
      </div>
    </form>
  );
};

/** One dot per rider: green = a driver has a seat for them, red ring = still waiting. */
const Seats = ({ wanted, taken }) =>
  wanted <= 30 ? (
    <div className="m-od__dots" aria-label={`${taken} of ${wanted} riders have a seat`}>
      {Array.from({ length: wanted }, (_, i) => (
        <i key={i} className={i < taken ? "is-on" : ""} />
      ))}
    </div>
  ) : (
    <div className="m-rq__bar">
      <i style={{ width: `${(100 * taken) / wanted}%` }} />
    </div>
  );

const STATUS = {
  verified: ["Verified", "is-ok"],
  pending: ["Awaiting verification", "is-wait"],
  suspended: ["Suspended", "is-bad"],
};
const KIND_ICON = { car: "car", pass: "pass", train: "train", flight: "plane" };
const short = (d) => (d ? prettyDate(String(d).slice(0, 10), { day: "numeric", month: "short" }) : "");

/** Add or edit a hire car, with a photo. */
const CarForm = ({ me, car, cities, onSaved, onClose }) => {
  const [f, setF] = useState(() => ({
    name: car?.name || "",
    category: car?.category || "Sedan",
    seats: car?.seats || 5,
    bags: car?.bags ?? 2,
    transmission: car?.transmission || "Manual",
    daily_rate: car?.daily_rate || "",
    chauffeur_daily_rate: car?.chauffeur_daily_rate || "",
    chauffeur_required: !!car?.chauffeur_required,
    one_way_fee: car?.one_way_fee || "",
    deposit: car?.deposit || "",
    units: car?.units || 1,
    locations: (car?.locations || [me.operator.city_id]).map(String),
    features: (car?.features || []).join(", "),
  }));
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(car?.image || null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) =>
    setF((x) => ({
      ...x,
      [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  const placeName = (id) => (cities.find((c) => c.id === id)?.name || me.operator.city).split(",")[0];
  const toggleCity = (id) =>
    setF((x) => ({
      ...x,
      locations: x.locations.includes(id) ? x.locations.filter((y) => y !== id) : [...x.locations, id],
    }));
  const pick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => {
      if (k === "locations") v.forEach((l) => fd.append("locations[]", l));
      else fd.append(k, typeof v === "boolean" ? (v ? "1" : "0") : v);
    });
    if (photo) fd.append("image", photo);
    try {
      await operatorSaveCar(fd, car?.id);
      haptic("success");
      onSaved();
    } catch (err) {
      haptic("error");
      setErrors({ ...(err.errors || {}), _: err.message });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${car.name}? Paid bookings stay.`)) return;
    await operatorSaveCar({ delete: true }, car.id).catch(() => {});
    onSaved();
  };
  const week = Number(f.daily_rate || 0) * 7;

  return (
    <form onSubmit={submit} noValidate>
      <p className="m-kicker">{car ? "Edit car" : "Add a car"}</p>
      <h3 className="m-sheet__title">{car ? car.name : "List a hire car"}</h3>
      <label className={`m-oc__photo${preview ? " has-img" : ""}${errors.image ? " is-bad" : ""}`}>
        {preview ? (
          <img src={preview} alt="" />
        ) : (
          <span>
            <Icon name="car" />
            <b>Add a photo</b>
            <small>A clear side view sells best. JPG, PNG or WebP.</small>
          </span>
        )}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
        {preview && <em>Change photo</em>}
      </label>
      {errors.image && <p className="m-sheet__err">{errors.image}</p>}
      <div className="m-pass__opts">
        <Field label="Make, model and year" error={errors.name} wide>
          <input value={f.name} onChange={set("name")} placeholder="e.g. Toyota Fortuner 2021" />
        </Field>
        <Field label="Type" error={errors.category}>
          <select value={f.category} onChange={set("category")}>
            {["Economy", "Sedan", "SUV", "SUV 4x4", "Pickup 4x4", "Minibus", "Executive", "Luxury"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Gearbox">
          <select value={f.transmission} onChange={set("transmission")}>
            <option>Manual</option>
            <option>Automatic</option>
          </select>
        </Field>
        <Field label="Seats" error={errors.seats}>
          <input value={f.seats} onChange={set("seats")} type="number" min="2" max="70" inputMode="numeric" />
        </Field>
        <Field label="Bags">
          <input value={f.bags} onChange={set("bags")} type="number" min="0" max="20" inputMode="numeric" />
        </Field>
        <Field label="Price per day ($)" error={errors.daily_rate}>
          <input value={f.daily_rate} onChange={set("daily_rate")} type="number" min="5" step="1" inputMode="decimal" />
        </Field>
        <Field label="How many of this car?" error={errors.units}>
          <input value={f.units} onChange={set("units")} type="number" min="1" max="50" inputMode="numeric" />
        </Field>
        <Field label="Refundable deposit ($)">
          <input value={f.deposit} onChange={set("deposit")} type="number" min="200" inputMode="decimal" placeholder="200 (you collect it at pick-up)" />
        </Field>
        <Field label="One-way drop-off fee ($)">
          <input value={f.one_way_fee} onChange={set("one_way_fee")} type="number" min="0" inputMode="decimal" placeholder="Optional" />
        </Field>
        <Field label="Driver per day ($)">
          <input value={f.chauffeur_daily_rate} onChange={set("chauffeur_daily_rate")} type="number" min="0" inputMode="decimal" placeholder="Leave empty if self-drive only" />
        </Field>
        <label className="m-in m-oc__check">
          <span>Driver</span>
          <span className="m-oc__tick">
            <input type="checkbox" checked={f.chauffeur_required} onChange={set("chauffeur_required")} /> Always comes with a driver
          </span>
        </label>
        <div className={`m-in m-in--wide${errors.locations ? " is-bad" : ""}`}>
          <span>Where customers can collect it</span>
          <div className="m-oc__cities">
            {f.locations.map((id) => (
              <button type="button" key={id} className="is-on" aria-label={`Remove ${placeName(id)}`} onClick={() => toggleCity(id)}>
                {placeName(id)} <span aria-hidden="true">×</span>
              </button>
            ))}
            <select className="m-oc__add" value="" onChange={(e) => e.target.value && toggleCity(e.target.value)} aria-label="Add a pick-up place">
              <option value="">+ Add a place</option>
              {cities
                .filter((c) => !f.locations.includes(c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
          {errors.locations && <small>{errors.locations}</small>}
        </div>
        <Field label="Features (comma separated)" wide>
          <input value={f.features} onChange={set("features")} placeholder="Aircon, Bluetooth, Unlimited km" />
        </Field>
        {week > 0 && (
          <div className="m-od__earn m-in--wide">
            <span>Rented for a week, you get</span>
            <b>{money(Math.round(week))}</b>
            <small>your full rate, no commission</small>
          </div>
        )}
      </div>
      {errors._ && <p className="m-sheet__err">{errors._}</p>}
      <div className="m-sheet__actions">
        {car && (
          <button type="button" className="m-btn m-btn--ghost m-oc__del" onClick={remove}>
            Remove car
          </button>
        )}
        <button className="m-btn" disabled={busy} data-haptic="medium">
          {busy ? "Saving…" : car ? "Save changes" : "List this car"}
        </button>
      </div>
    </form>
  );
};

/** Paid bookings: call or WhatsApp the customer, mark done, or say you can't do it. */
const Sales = ({ bookings, reload, limit }) => {
  const [cancel, setCancel] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (ref, body) => {
    setBusy(true);
    try {
      await operatorBooking(ref, body);
      haptic("success");
      setCancel(null);
      setReason("");
      reload();
    } catch (e) {
      window.alert(e.message);
    } finally {
      setBusy(false);
    }
  };
  const list = limit ? bookings.slice(0, limit) : bookings;
  if (!bookings.length)
    return (
      <div className="m-od__empty m-od__empty--sm">
        <b>No sales yet</b>
        <p>Every booking shows here once the customer has paid, with their name and number.</p>
      </div>
    );
  return (
    <div className="m-os">
      {list.map((b) => {
        const wa = b.phone ? toWhatsApp(b.phone) : null;
        const tone = b.payment_status === "paid" ? b.status : b.payment_status === "unpaid" ? "paying" : "cancelled";
        return (
          <article className={`m-os__row is-${tone}`} key={b.ref}>
            <span className="m-os__icon">
              <Icon name={KIND_ICON[b.kind] || "ticket"} />
            </span>
            <div className="m-os__main">
              <div className="m-os__top">
                <b>{b.name}</b>
                <span className={`m-od__st is-${tone}`}>{tone === "paying" ? "paying now" : tone === "confirmed" ? "paid · upcoming" : tone}</span>
                <span className="m-os__ref">{b.ref}</span>
              </div>
              <small>
                {b.pass}
                {b.start ? ` · ${short(b.start)}${b.end ? ` – ${short(b.end)}` : ""}` : ""}
                {b.plan === "week" || b.plan === "month" ? ` · ${b.plan}` : ""}
              </small>
              {b.pickup && (
                <small>
                  <Icon name="home" /> {b.pickup}
                </small>
              )}
              {b.cancel_reason && <small className="m-os__why">Cancelled: {b.cancel_reason}</small>}
              {cancel === b.ref && (
                <div className="m-os__cancel">
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why can't you do it? The customer sees this." autoFocus />
                  <button type="button" className="m-pop__small" onClick={() => setCancel(null)}>
                    Back
                  </button>
                  <button type="button" className="m-pop__small m-pop__small--danger" disabled={busy || reason.trim().length < 5} onClick={() => act(b.ref, { action: "cancel", reason })}>
                    Cancel & refund
                  </button>
                </div>
              )}
            </div>
            <div className="m-os__money">
              <b>{b.share != null ? money(b.share) : money(b.amount)}</b>
              <small>{b.share != null ? `of ${money(b.amount)}` : "price"}</small>
            </div>
            <div className="m-os__acts">
              {b.phone && (
                <a className="m-od__call" href={`tel:${b.phone}`} aria-label={`Call ${b.name}`}>
                  <Icon name="phone" />
                </a>
              )}
              {wa && (
                <a
                  className="m-od__call is-wa"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi ${b.name.split(" ")[0]}, this is about your Bus263 booking ${b.ref}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                >
                  <WhatsAppGlyph />
                </a>
              )}
              {b.status === "confirmed" && b.payment_status === "paid" && cancel !== b.ref && (
                <>
                  <button type="button" className="m-pop__small m-pop__small--primary" disabled={busy} onClick={() => act(b.ref, { action: "complete" })}>
                    Done
                  </button>
                  <button type="button" className="m-od__link" onClick={() => setCancel(b.ref)}>
                    Can't do it
                  </button>
                </>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};

const METHODS = {
  smilecash: "SmileCash",
  ecocash: "EcoCash",
  onemoney: "OneMoney",
  innbucks: "InnBucks",
  bank: "Bank",
};

const Money = ({ me, reload }) => {
  const m = me.money;
  const op = me.operator;
  const [f, setF] = useState({
    payout_method: op.payout_method || "smilecash",
    payout_account: op.payout_account || op.phone,
    email: op.email || "",
  });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: e.target.value }));
  };
  const save = async (e) => {
    e.preventDefault();
    setErrors({});
    try {
      await operatorSaveProfile(f);
      setSaved(true);
      haptic("success");
      reload();
    } catch (err) {
      setErrors({ ...(err.errors || {}), _: err.message });
    }
  };
  return (
    <div className="m-om">
      <div className="m-om__cards">
        <div className="is-owed">
          <small>Owed to you now</small>
          <b>{money(m.owed)}</b>
          <em>{m.owed > 0 ? `We pay this to your ${METHODS[op.payout_method] || "account"} soon` : "Nothing waiting"}</em>
        </div>
        <div>
          <small>Upcoming</small>
          <b>{money(m.upcoming)}</b>
          <em>Paid by customers, yours after the trip</em>
        </div>
        <div>
          <small>Paid out so far</small>
          <b>{money(m.paid_out)}</b>
          <em>
            {me.payouts.length} payment{me.payouts.length === 1 ? "" : "s"}
          </em>
        </div>
        <div>
          <small>Total sales</small>
          <b>{money(m.sales)}</b>
          <em>Your full price, no commission</em>
        </div>
      </div>
      <div className="m-om__grid">
        <form className="m-om__box" onSubmit={save} noValidate>
          <h3>Where we pay you</h3>
          <p>Your share of each booking becomes payable once the trip or rental is done. Tap “Done” on a sale, or it happens the day after it ends.</p>
          <div className="m-seg" role="radiogroup" aria-label="Payout method">
            {Object.entries(METHODS).map(([k, v]) => (
              <button
                type="button"
                key={k}
                role="radio"
                aria-checked={f.payout_method === k}
                className={f.payout_method === k ? "is-on" : ""}
                onClick={() => setF((x) => ({ ...x, payout_method: k }))}
              >
                {v}
              </button>
            ))}
          </div>
          {m.payout_fees && (
            <p style={{ marginTop: 10 }}>
              The cost of sending your money comes out of each payout:{" "}
              {Object.entries(METHODS)
                .map(([k, v]) => `${v} ${m.payout_fees[k]}%`)
                .join(" · ")}
              . SmileCash is the cheapest.
            </p>
          )}
          <div className="m-pass__opts" style={{ marginTop: 12 }}>
            <Field label={f.payout_method === "bank" ? "Bank, branch and account number" : `${METHODS[f.payout_method]} number`} error={errors.payout_account} wide>
              <input value={f.payout_account} onChange={set("payout_account")} />
            </Field>
            <Field label="Email for receipts" error={errors.email} wide>
              <input value={f.email} onChange={set("email")} type="email" />
            </Field>
          </div>
          {errors._ && <p className="m-sheet__err">{errors._}</p>}
          <button className="m-btn">{saved ? "Saved" : "Save payout details"}</button>
        </form>
        <div className="m-om__box">
          <h3>Payouts</h3>
          {me.payouts.length === 0 ? (
            <p>No payouts yet.</p>
          ) : (
            <ul className="m-om__list">
              {me.payouts.map((p) => (
                <li key={p.id}>
                  <span>
                    {short(p.created_at)} · {METHODS[p.method] || p.method}
                    {p.reference ? ` · ${p.reference}` : ""}
                    {Number(p.fee) > 0 ? ` · ${money(p.amount)} less ${money(p.fee)} sending fee` : ""}
                  </span>
                  <b>{money(Number(p.amount) - Number(p.fee || 0))}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const Cars = ({ me, verified, onEdit, reload }) => {
  const toggle = async (c) => {
    haptic("light");
    await operatorSaveCar({ active: !c.active }, c.id).catch(() => {});
    reload();
  };
  return (
    <>
      <div className="m-od__secHead">
        <div>
          <h2>Your hire cars</h2>
          <p>Customers pay the full rental online when they book. A car can't be double-booked: once all of a model are out, it shows as booked for those dates.</p>
        </div>
        <button type="button" className="m-pop__small m-pop__small--primary" disabled={!verified} onClick={() => onEdit({ type: "car" })}>
          <Icon name="plus" /> Add car
        </button>
      </div>
      {me.cars.length === 0 ? (
        <div className="m-od__empty">
          <Icon name="car" />
          <b>No cars listed yet</b>
          <p>{verified ? "Add your first car: photo, price per day and where to collect it." : "You can list cars once we've verified you."}</p>
        </div>
      ) : (
        <div className="m-oc">
          {me.cars.map((c) => (
            <article className={`m-oc__card${c.active ? "" : " is-paused"}`} key={c.id}>
              <div className="m-oc__img">{c.image ? <img src={c.image} alt="" loading="lazy" /> : <Icon name="car" />}</div>
              <div className="m-oc__body">
                <div className="m-od__pTop">
                  <b>{c.name}</b>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={c.active}
                    className="m-od__switch"
                    disabled={!verified}
                    onClick={() => toggle(c)}
                    aria-label={c.active ? "Hide this car" : "Show this car"}
                  >
                    <i />
                    <span>{c.active ? "Live" : "Hidden"}</span>
                  </button>
                </div>
                <small>
                  {c.category} · {c.seats} seats · {c.transmission} · {c.units} in fleet
                </small>
                <div className="m-od__pFoot">
                  <span>
                    <b>{money(c.daily_rate)}</b>/day
                    {c.deposit ? ` · ${money(c.deposit)} deposit` : ""}
                  </span>
                  <button type="button" className="m-od__link" disabled={!verified} onClick={() => onEdit({ type: "car", car: c })}>
                    Edit
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
};

const Dashboard = ({ me, reload, onOut }) => {
  const op = me.operator;
  const drives = op.services.includes("commute") || op.services.includes("city");
  const sellsCars = op.services.includes("cars") || me.cars.length > 0;
  const [tab, setTab] = useState(drives ? "overview" : "cars");
  const [form, setForm] = useState(null);
  const cities = useLocations();
  const verified = op.status === "verified";
  const city = op.city.split(",")[0];
  const close = useCallback(() => setForm(null), []);
  useEffect(() => {
    if (!form) return;
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("m-noscroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("m-noscroll");
    };
  }, [form, close]);

  const waiting = me.routes.reduce((n, r) => n + r.open, 0);
  const paidSales = me.bookings.filter((b) => b.payment_status === "paid");
  const upcoming = paidSales.filter((b) => b.status === "confirmed").length;
  const toggle = async (p) => {
    haptic("light");
    await operatorSavePass({ active: !p.active }, p.id).catch(() => {});
    reload();
  };
  const [label, tone] = STATUS[op.status] || STATUS.pending;
  const tabs = [...(drives ? [["overview", "Routes & passes"]] : []), ...(sellsCars ? [["cars", "Cars"]] : []), ["sales", `Sales${upcoming ? ` · ${upcoming}` : ""}`], ["money", "Money"]];

  return (
    <div className="m-od">
      <header className="m-od__top">
        <div className="m-od__who">
          <span className="m-od__avatar" aria-hidden="true">
            {initials(op.name)}
          </span>
          <div>
            <div className="m-od__nameRow">
              <h1>{op.name}</h1>
              <span className={`m-od__badge ${tone}`}>
                {verified && <Icon name="shield" />}
                {label}
              </span>
            </div>
            <div className="m-od__chips">
              <span>
                <Icon name="pin" /> {city}
              </span>
              {drives && op.vehicle_reg && (
                <span>
                  <Icon name="bus" /> {op.vehicle} · {op.vehicle_reg}
                </span>
              )}
              {drives && op.seats > 0 && (
                <span>
                  <Icon name="seat" /> {op.seats} seats
                </span>
              )}
              {sellsCars && (
                <span>
                  <Icon name="car" /> {me.cars.length} car
                  {me.cars.length === 1 ? "" : "s"} listed
                </span>
              )}
            </div>
          </div>
        </div>
        <button type="button" className="m-pop__small" onClick={onOut}>
          Sign out
        </button>
      </header>

      {op.status === "pending" && (
        <ol className="m-od__steps" aria-label="Getting verified">
          <li className="is-done">
            <span>
              <Icon name="check" />
            </span>
            <div>
              <b>Account created</b>
              <small>Your details are with us</small>
            </div>
          </li>
          <li className="is-now">
            <span>2</span>
            <div>
              <b>We call you</b>
              <small>
                To check your ID{drives ? ", licence" : ""} and vehicles on {op.phone}, usually within a working day
              </small>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <b>Start selling</b>
              <small>{drives ? "Take seats on routes and publish passes" : "List your cars"}; customers pay online</small>
            </div>
          </li>
        </ol>
      )}
      {verified && !op.payout_method && (
        <button type="button" className="m-od__nudge" onClick={() => setTab("money")}>
          <Icon name="wallet" />{" "}
          <span>
            <b>Add your payout details</b> so we can pay you your share of each booking.
          </span>{" "}
          <Icon name="arrow" />
        </button>
      )}

      <div className="m-od__kpis">
        <div className="m-od__kpi">
          <span className="m-od__kIcon">
            <Icon name="card" />
          </span>
          <small>Sales paid online</small>
          <b>{money(me.money.sales)}</b>
          <em>
            {paidSales.length} booking{paidSales.length === 1 ? "" : "s"}
          </em>
        </div>
        <div className="m-od__kpi">
          <span className="m-od__kIcon">
            <Icon name="wallet" />
          </span>
          <small>Owed to you</small>
          <b>{money(me.money.owed)}</b>
          <em>+ {money(me.money.upcoming)} after upcoming trips</em>
        </div>
        {drives ? (
          <div className="m-od__kpi is-hot">
            <span className="m-od__kIcon">
              <Icon name="user" />
            </span>
            <small>Riders waiting</small>
            <b>{waiting}</b>
            <em>
              on {me.routes.filter((r) => r.open > 0).length} routes in {city}
            </em>
          </div>
        ) : (
          <div className="m-od__kpi">
            <span className="m-od__kIcon">
              <Icon name="calendar" />
            </span>
            <small>Upcoming rentals</small>
            <b>{upcoming}</b>
            <em>paid, not yet done</em>
          </div>
        )}
        <div className="m-od__kpi">
          <span className="m-od__kIcon">
            <Icon name={drives ? "pass" : "car"} />
          </span>
          <small>Live listings</small>
          <b>{me.passes.filter((p) => p.active).length + me.cars.filter((c) => c.active).length}</b>
          <em>{me.passes.filter((p) => !p.active).length + me.cars.filter((c) => !c.active).length} paused</em>
        </div>
      </div>

      <div className="m-od__tabs" role="tablist">
        {tabs.map(([k, v]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>
            {v}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="m-od__grid">
          <section>
            <div className="m-od__secHead">
              <div>
                <h2>Riders waiting for a driver</h2>
                <p>Most unmet demand first. Each dot is a rider; green ones already have a seat.</p>
              </div>
            </div>
            {me.routes.length === 0 ? (
              <div className="m-od__empty">
                <Icon name="search" />
                <b>No route requests in {city} yet</b>
                <p>Publish your own route, and share the Passes page with your regular riders so they can book you.</p>
              </div>
            ) : (
              <div className="m-od__list">
                {me.routes.map((r) => {
                  const taken = Math.min(r.offered, r.wanted);
                  const fill = Math.min(r.open, op.seats);
                  const ref = r.bids[0]?.price;
                  return (
                    <article className={`m-od__demand${r.open ? "" : " is-covered"}`} key={r.id}>
                      <div className="m-od__dTop">
                        <div>
                          <h3>
                            {r.from} <span aria-hidden="true">→</span> {r.to}
                          </h3>
                          <p className="m-od__times">
                            <span className="m-od__time">
                              <Icon name="clock" /> {timeWindow(r.depart_window, r.depart_time)}
                            </span>
                            {r.return_window && <span>home {timeWindow(r.return_window)}</span>}
                            <span>{dayText(r.weekdays)}</span>
                          </p>
                        </div>
                        {r.open > 0 ? <span className="m-od__open">{r.open} open</span> : <span className="m-od__open is-ok">Covered</span>}
                      </div>
                      <Seats wanted={r.wanted} taken={taken} />
                      <p className="m-od__legend">
                        {r.wanted} want it · {r.offered} seats offered
                        {r.bids.length ? ` by ${r.bids.length} driver${r.bids.length > 1 ? "s" : ""} · lowest ${money(ref)}/wk` : " · no driver yet"}
                      </p>
                      {r.pickup_areas.length > 0 && (
                        <div className="m-od__areas">
                          {r.pickup_areas.slice(0, 6).map((a) => (
                            <span key={a}>{a}</span>
                          ))}
                          {r.pickup_areas.length > 6 && <span>+{r.pickup_areas.length - 6}</span>}
                        </div>
                      )}
                      <div className="m-od__dFoot">
                        <span>
                          {r.mine ? (
                            <>You run this route</>
                          ) : r.open > 0 ? (
                            ref ? (
                              <>
                                {fill} seats at {money(ref)} = <b>{money(fill * ref)}/week</b>
                              </>
                            ) : (
                              <>Be the first driver: set your own price</>
                            )
                          ) : (
                            <>All riders have a seat</>
                          )}
                        </span>
                        {r.mine ? (
                          <span className="m-od__open is-ok">
                            <Icon name="check" /> Yours
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="m-pop__small m-pop__small--primary"
                            disabled={!verified || !r.open}
                            title={verified ? "" : "Available once you're verified"}
                            onClick={() => setForm({ type: "commute", route: r })}
                            data-haptic="medium"
                          >
                            Take seats
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside>
            <div className="m-od__secHead">
              <h2>Your passes</h2>
              <div className="m-od__adds">
                <button type="button" className="m-pop__small" disabled={!verified} onClick={() => setForm({ type: "commute" })}>
                  <Icon name="plus" /> Route
                </button>
                {op.services.includes("city") && (
                  <button type="button" className="m-pop__small" disabled={!verified} onClick={() => setForm({ type: "city" })}>
                    <Icon name="plus" /> City pass
                  </button>
                )}
              </div>
            </div>
            {me.passes.length === 0 ? (
              <div className="m-od__empty m-od__empty--sm">
                <b>No passes yet</b>
                <p>{verified ? "Take seats on a route, or add your own." : "You can publish once you're verified."}</p>
              </div>
            ) : (
              <div className="m-od__list">
                {me.passes.map((p) => {
                  const isCommute = p.period === "Commute";
                  const used = isCommute ? p.seats - p.seats_left : 0;
                  return (
                    <article className={`m-od__pass${p.active ? "" : " is-paused"}`} key={p.id}>
                      <div className="m-od__pTop">
                        <b>{isCommute ? `${p.from} → ${p.to}` : p.name}</b>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.active}
                          className="m-od__switch"
                          disabled={!verified}
                          onClick={() => toggle(p)}
                          aria-label={p.active ? "Pause this pass" : "Make this pass live"}
                        >
                          <i />
                          <span>{p.active ? "Live" : "Paused"}</span>
                        </button>
                      </div>
                      <small>{isCommute ? `${p.depart_time}${p.return_time ? ` · home ${p.return_time}` : ""} · ${dayText(p.weekdays)}` : "City pass · per day"}</small>
                      {isCommute && (
                        <div className="m-cm__seats">
                          <div>
                            <i
                              style={{
                                width: `${(100 * used) / Math.max(1, p.seats)}%`,
                              }}
                            />
                          </div>
                          <small>
                            {used} of {p.seats} seats booked
                          </small>
                        </div>
                      )}
                      <div className="m-od__pFoot">
                        <span>
                          <b>{money(p.price)}</b>/{isCommute ? "wk" : "day"}
                          {p.price_month ? (
                            <>
                              {" "}
                              · <b>{money(p.price_month)}</b>/mo
                            </>
                          ) : null}
                        </span>
                        <button
                          type="button"
                          className="m-od__link"
                          disabled={!verified}
                          onClick={() =>
                            setForm({
                              type: isCommute ? "commute" : "city",
                              pass: p,
                            })
                          }
                        >
                          Edit
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="m-od__secHead" style={{ marginTop: 26 }}>
              <h2>Latest sales</h2>
              {me.bookings.length > 3 && (
                <button type="button" className="m-od__link" onClick={() => setTab("sales")}>
                  See all
                </button>
              )}
            </div>
            <Sales bookings={me.bookings} reload={reload} limit={3} />
          </aside>
        </div>
      )}
      {tab === "cars" && <Cars me={me} verified={verified} onEdit={setForm} reload={reload} />}
      {tab === "sales" && (
        <>
          <div className="m-od__secHead">
            <div>
              <h2>Sales</h2>
              <p>Customers have paid for these. Contact them before the day, then tap Done after the trip or rental.</p>
            </div>
          </div>
          <Sales bookings={me.bookings} reload={reload} />
        </>
      )}
      {tab === "money" && <Money me={me} reload={reload} />}

      {form && (
        <Portal>
          <div className="m-sheet" role="dialog" aria-modal="true" aria-label={form.type === "car" ? "Car" : "Pass"} onMouseDown={(e) => e.target === e.currentTarget && close()}>
            <div className="m-sheet__panel">
              <button type="button" className="m-sheet__close" onClick={close} aria-label="Close">
                <Icon name="plus" />
              </button>
              {form.type === "car" ? (
                <CarForm
                  me={me}
                  car={form.car}
                  cities={cities}
                  onClose={close}
                  onSaved={() => {
                    close();
                    reload();
                  }}
                />
              ) : (
                <PassForm
                  me={me}
                  start={form}
                  onClose={close}
                  onSaved={() => {
                    close();
                    reload();
                  }}
                />
              )}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};

const Operators = () => {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(!!operatorToken());

  const reload = useCallback(() => {
    if (!operatorToken()) return setLoading(false);
    operatorMe()
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);
  useEffect(reload, [reload]);

  return (
    <Layout title="Partners: sell commute routes, city passes and hire cars on Bus263">
      <div className="m-pop">
        <Container>
          {loading ? (
            <div className="m-skel-card" style={{ height: 320, borderRadius: 22 }} />
          ) : me ? (
            <Dashboard
              me={me}
              reload={reload}
              onOut={() => {
                operatorLogout();
                setMe(null);
              }}
            />
          ) : (
            <Auth onIn={reload} />
          )}
          <p className="m-sheet__fine" style={{ marginTop: 28 }}>
            Looking for a ride instead? <Link to="/passes">See passes</Link>
          </p>
        </Container>
      </div>
    </Layout>
  );
};

export default Operators;
