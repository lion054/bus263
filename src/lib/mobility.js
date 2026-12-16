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

const qs = (o) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();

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
export const prettyDate = (s, opts = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("en-ZW", opts);
export const prettyDateTime = (s) =>
  new Date(s).toLocaleString("en-ZW", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const duration = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${pad(min % 60)}m` : ""}`;
export const money = (v) => `$${Number(v).toLocaleString("en-US", { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---- flights: our server builds the affiliate link and logs the click, then redirects to the partner
export const flightUrl = ({ from, to, depart, ret, adults = 1 }) =>
  `${API}/go/flights?${qs({ from, to, depart, return: ret || "", adults })}`;

// Turn an admin contact number into a wa.me id. Local Zimbabwe numbers (07xx…) get +263.
export const toWhatsApp = (raw) => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `263${d.slice(1)}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
};
