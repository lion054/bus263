/*
 * Extras added to a bus booking after the seat is chosen: a car, an airport transfer, a city day pass or a kombi
 * route pass in the destination city. They are held and paid together with the bus in one payment, and appear
 * on the same e-ticket. Stored in localStorage "tripExtras" so the step survives a refresh.
 */

const KEY = "tripExtras";

/** What the traveller is booking: Bus only, Bus + Pass (transfer or city pass) or Bus + Car (return trips). */
export const PLANS = [
  { id: "bus", label: "Bus only", hint: "Just the ticket", icon: null },
  { id: "pass", label: "Bus + Pass", hint: "Airport transfer or city pass", icon: "pass" },
  { id: "car", label: "Bus + Car", hint: "Car hire on return trips", icon: "car" },
];
export const getPlan = () => {
  const p = localStorage.getItem("tripPlan");
  return PLANS.some((x) => x.id === p) ? p : "bus";
};
export const setTripPlan = (p) => {
  localStorage.setItem("tripPlan", p);
  window.dispatchEvent(new Event("tripextras"));
};
const EVENT = "tripextras";

const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch (e) {
    return null;
  }
};

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const money = (v) => `$${Number(v || 0).toFixed(Number(v) % 1 ? 2 : 0)}`;

// "01:00 PM" / "13:00" → [13, 0]
const clock = (t) => {
  const m = String(t || "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return [12, 0];
  let h = Number(m[1]) % 12;
  if (!m[3]) h = Number(m[1]);
  else if (m[3].toUpperCase() === "PM") h += 12;
  return [h, Number(m[2])];
};
// "2027-1-1" or "2027-01-01" → Date at midnight
const day0 = (v) => {
  const m = String(v || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(NaN);
};
const at = (date, time) => {
  const [h, mi] = clock(time);
  const d = day0(date);
  d.setHours(h, mi, 0, 0);
  return d;
};

/** Where and when the traveller arrives, from what the seat step stored. Null when there is no bus in the basket. */
export const tripContext = () => {
  const booking = read("bookingInfo");
  const journey = read("journeyInfo");
  if (!booking?.summary) return null;
  const round = journey?.isRoundTrip && !journey?.connection && journey?.summary;
  const out = round ? journey : booking;
  const back = round ? booking : null;
  const stops = out.summary.stops || [];
  const last = stops[stops.length - 1];
  if (!last?.id || !out.summary.date) return null;
  const arrive = at(out.summary.date, out.summary.end);
  if (arrive.getHours() < Number(clock(out.summary.start)[0]) && out.summary.hours && Number(out.summary.hours) > 0) arrive.setDate(arrive.getDate() + 1);
  const leave = back?.summary?.date ? at(back.summary.date, back.summary.start) : null;
  if (isNaN(arrive) || (leave && isNaN(leave))) return null;
  return {
    city: Number(last.id),
    cityName: String(last.name || "").split(",")[0],
    arrive,
    arriveDay: ymd(arrive),
    leave,
    leaveDay: leave ? ymd(leave) : null,
    stand: out.summary.dropping?.name || "",
    pax: Math.max(1, Number(out.totalseat || (out.summary.seats || []).length || 1)),
    busTotal: Number(out.grandtotal || 0) + (back ? Number(back.grandtotal || 0) : 0),
    key: `${out.trip_id}-${out.subtripId}-${out.summary.date}-${out.seatnumbers}`,
  };
};

/** Extras for the bus in the basket (dropped automatically when the bus changes). */
export const getExtras = () => {
  const s = read(KEY);
  const ctx = tripContext();
  if (!s || !ctx || s.key !== ctx.key) return [];
  return Array.isArray(s.items) ? s.items : [];
};

const save = (items) => {
  const ctx = tripContext();
  if (!ctx) return;
  localStorage.setItem(KEY, JSON.stringify({ key: ctx.key, items }));
  window.dispatchEvent(new Event(EVENT));
};

export const addExtra = (item) => save([...getExtras().filter((x) => x.id !== item.id && !(item.kind === "car" && x.kind === "car")), item]);
export const removeExtra = (id) => save(getExtras().filter((x) => x.id !== id));
export const clearExtras = () => {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
};
export const extrasTotal = (items = getExtras()) => items.reduce((a, x) => a + Number(x.amount || 0), 0);
export const onExtras = (fn) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};

/** The exact price from the server (the same pricing used when the booking is held). */
export const quoteExtra = async (kind, details) => {
  const r = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/mobility/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, details }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.status !== "success") throw new Error(j.message || "Could not price this. Please try again.");
  return j.data;
};

/** What the booking request sends: kind + details per extra. */
export const extrasPayload = (items = getExtras()) => items.map((x) => ({ kind: x.kind, title: x.title, details: x.details }));
