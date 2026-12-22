// Flights · Trains · Cars · Passes — client for /modules/api/v1/mobility
import { readCache } from "./cache";

const API = `${process.env.REACT_APP_API_MODULE_DOMAIN}/mobility`;

const getJson = async (url) => {
  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Something went wrong"), { errors: json.errors });
  return json;
};

let configPromise;
export const mobilityConfig = () => {
  if (!configPromise) {
    configPromise = getJson(`${API}/config`)
      .then((r) => {
        try {
          localStorage.setItem("bus:cache:mobility", JSON.stringify({ v: r.data, t: Date.now() }));
        } catch (e) {}
        return r.data;
      })
      .catch((e) => {
        configPromise = null;
        const cached = readCache("mobility");
        if (cached) return cached;
        throw e;
      });
  }
  return configPromise;
};
export const cachedMobilityConfig = () => readCache("mobility");

const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();

export const fetchCars = (p) => getJson(`${API}/cars?${qs(p)}`);
export const fetchTrains = (p) => getJson(`${API}/trains?${qs(p)}`);
export const fetchPasses = (p) => getJson(`${API}/passes?${qs(p)}`);

export async function createRequest(body) {
  const res = await fetch(`${API}/requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Could not send your request"), { errors: json.errors || {} });
  return json.data;
}

export const trackRequest = (ref, phone) => getJson(`${API}/requests/${encodeURIComponent(ref.trim().toUpperCase())}?${qs({ phone })}`);

// ---- dates (local time, no UTC shifting)
const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localDateTime = (d) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const atHour = (d, h) => {
  const x = new Date(d);
  x.setHours(h, 0, 0, 0);
  return x;
};
/*
 * One date style everywhere, the same on every phone: "17 Jun 2027", "Thu 17 Jun 2027", "Thu 17 Jun 2027, 14:00".
 * Accepts a Date, a timestamp in seconds, "2027-6-17" or "2027-06-17T14:00".
 */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const toDate = (v) => {
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v < 1e11 ? v * 1000 : v);
  const m = String(v || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) : new Date(v);
};
export const fmtDate = (v, { weekday = true, year = true } = {}) => {
  const d = toDate(v);
  if (isNaN(d)) return "";
  return `${weekday ? `${DOW[d.getDay()]} ` : ""}${d.getDate()} ${MON[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ""}`;
};
export const fmtTime = (v) => {
  const d = toDate(v);
  return isNaN(d) ? "" : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fmtDateTime = (v) => `${fmtDate(v)}, ${fmtTime(v)}`;
// older callers: the options only choose whether the weekday shows
export const prettyDate = (s, opts = {}) => fmtDate(s, { weekday: opts.weekday !== undefined || !opts.day });
export const prettyDateTime = (s) => fmtDateTime(s);
export const duration = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${pad(min % 60)}m` : ""}`;
export const money = (v) => `$${Number(v).toLocaleString("en-US", { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---- flights: our server builds the affiliate link and logs the click, then redirects to the partner
export const flightUrl = ({ from, to, depart, ret, adults = 1 }) => `${API}/go/flights?${qs({ from, to, depart, return: ret || "", adults })}`;

// Turn an admin contact number into a wa.me id. Local Zimbabwe numbers (07xx…) get +263.
export const toWhatsApp = (raw) => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `263${d.slice(1)}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
};

// ---- commute passes: route requests ("I want this too") and operators
const send = async (url, body, headers = {}) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body || {}) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Something went wrong"), { errors: json.errors || {}, status: res.status });
  return json.data;
};

export const fetchRoutes = (p) => getJson(`${API}/routes?${qs(p)}`);
/** Kombi routes sold as route passes (?city=). */
export const fetchCityRoutes = (p) => getJson(`${API}/city-routes?${qs(p)}`);
/** OpenStreetMap places near a city (proxied and cached by the backend). */
export const searchPlaces = (q, [lat, lon]) => getJson(`${API}/places?${qs({ q, lat, lon })}`);
export const requestRoute = (body) => send(`${API}/routes`, body);
export const wantRoute = (id, body) => send(`${API}/routes/${id}/want`, body);

const OP_TOKEN = "bus:operator";
export const operatorToken = () => {
  try {
    return localStorage.getItem(OP_TOKEN) || "";
  } catch (e) {
    return "";
  }
};
const opHeaders = () => ({ "X-Operator-Token": operatorToken() });
const keepToken = (d) => {
  try {
    localStorage.setItem(OP_TOKEN, d.token);
  } catch (e) {}
  return d;
};
export const operatorSignup = (body) => send(`${API}/operators/signup`, body).then(keepToken);
export const operatorLogin = (body) => send(`${API}/operators/login`, body).then(keepToken);
export const operatorLogout = () =>
  send(`${API}/operators/logout`, {}, opHeaders())
    .catch(() => {})
    .finally(() => localStorage.removeItem(OP_TOKEN));
export const operatorMe = async () => {
  const res = await fetch(`${API}/operators/me`, { headers: opHeaders() });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) localStorage.removeItem(OP_TOKEN);
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Please sign in"), { status: res.status });
  return json.data;
};
export const operatorSavePass = (body, id) => send(`${API}/operators/passes${id ? `/${id}` : ""}`, body, opHeaders());
export const operatorSaveCar = async (data, id) => {
  // FormData (with a photo) goes as multipart; a plain object as JSON
  if (!(data instanceof FormData)) return send(`${API}/operators/cars${id ? `/${id}` : ""}`, data, opHeaders());
  const res = await fetch(`${API}/operators/cars${id ? `/${id}` : ""}`, { method: "POST", headers: opHeaders(), body: data });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Something went wrong"), { errors: json.errors || {}, status: res.status });
  return json.data;
};
export const operatorBooking = (ref, body) => send(`${API}/operators/bookings/${encodeURIComponent(ref)}`, body, opHeaders());
export const operatorSaveProfile = (body) => send(`${API}/operators/profile`, body, opHeaders());

/** A fresh Finivex checkout link for an unpaid booking (the phone proves it is theirs). */
export const payRequest = (ref, phone) => send(`${API}/requests/${encodeURIComponent(ref.trim().toUpperCase())}/pay`, { phone, callback_url: window.location.origin });

// "Town CBD", "CBD" and "town" are the same place; "Chitungwiza." is "chitungwiza"
export const placeKey = (s) => {
  const plain = String(s || "").toLowerCase();
  const core = plain.replace(/\b(the|cbd|centre|center|city|town|area|suburb)\b/g, " ").replace(/[^a-z0-9]+/g, "");
  return core || (plain.trim() ? "town" : "");
};
export const placeMatch = (place, query) => {
  const q = placeKey(query);
  if (!q) return true;
  const p = placeKey(place);
  return p.includes(q) || q.includes(p);
};
const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dayText = (w = []) => {
  const s = [...w].sort().join(",");
  if (s === "1,2,3,4,5") return "Mon–Fri";
  if (s === "1,2,3,4,5,6") return "Mon–Sat";
  if (s === "1,2,3,4,5,6,7") return "Every day";
  return w.map((d) => DAYS[d]).join(" ");
};
/** {from:"06:00", to:"06:30"} → "06:00–06:30" */
export const timeWindow = (w, fallback = "") => (!w ? fallback : w.from === w.to ? w.from : `${w.from}–${w.to}`);

/** What the customer pays when the payment gateway's fee (e.g. Finivex 2%) is passed on: total / (1 - fee%). */
export const withPayFee = (total, pct) => {
  const t = Number(total) || 0;
  const p = Number(pct) || 0;
  return p > 0 && t > 0 ? Math.round((t / (1 - p / 100)) * 100) / 100 : t;
};
