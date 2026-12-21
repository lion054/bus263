// Bus263 for Business — client for /modules/api/v1/business (coach operators)
const API = `${process.env.REACT_APP_API_MODULE_DOMAIN}/business`;
const KEY = "bus:biz:token";

export const bizToken = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch (e) {
    return "";
  }
};
const keep = (d) => {
  try {
    if (d && d.token) localStorage.setItem(KEY, d.token);
  } catch (e) {}
  return d;
};
export const bizForget = () => {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
};

async function call(path, { method = "GET", body, form } = {}) {
  const headers = {};
  const t = bizToken();
  if (t) headers["X-Business-Token"] = t;
  if (body && !form) headers["Content-Type"] = "application/json";
  const res = await fetch(`${API}/${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && t) bizForget();
  if (!res.ok || json.status !== "success") throw Object.assign(new Error(json.message || "Something went wrong"), { status: res.status, errors: json.errors || {} });
  return json.data;
}

const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();

export const biz = {
  plans: () => call("plans"),
  page: (slug) => call(`page/${encodeURIComponent(slug)}`),
  signup: (b) => call("signup", { method: "POST", body: b }).then(keep),
  login: (b) => call("login", { method: "POST", body: b }).then(keep),
  logout: () =>
    call("logout", { method: "POST" })
      .catch(() => {})
      .finally(bizForget),
  invite: (token) => call(`invite/${token}`),
  accept: (token, b) => call(`invite/${token}`, { method: "POST", body: b }).then(keep),
  me: () => call("me"),
  saveRoute: (b) => call("routes", { method: "POST", body: b }),
  removeRoute: (key) => call("routes/remove", { method: "POST", body: { key } }),
  saveBus: (b, id) => call(`fleet${id ? `/${id}` : ""}`, { method: "POST", body: b }),
  departures: (date) => call(`departures?${q({ date })}`),
  manifest: (trip, date) => call(`manifest/${trip}?${q({ date })}`),
  seats: (p) => call(`seats?${q(p)}`),
  sell: (b) => call("sell", { method: "POST", body: b }),
  board: (ref, undo) => call("board", { method: "POST", body: { ref, undo } }),
  staff: () => call("staff"),
  saveStaff: (b, id) => call(`staff${id ? `/${id}` : ""}`, { method: "POST", body: b }),
  cashup: (date, user) => call(`cashup?${q({ date, user })}`),
  submitCashup: (b) => call(`cashup?${q({ date: b.date })}`, { method: "POST", body: b }),
  cashups: (date) => call(`cashups?${q({ date })}`),
  reviewCashup: (id, date, b) => call(`cashups/${id}?${q({ date })}`, { method: "POST", body: b }),
  money: () => call("money"),
  payout: (b) => call("money/payout", { method: "POST", body: b }),
  payDue: () => call("money/pay", { method: "POST", body: {} }),
  plan: (plan) => call("plan", { method: "POST", body: { plan } }),
  settings: (data) => {
    if (data instanceof FormData) return call("settings", { method: "POST", form: data });
    return call("settings", { method: "POST", body: data });
  },
};

export const usd = (v) => {
  const n = Number(v) || 0;
  return `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
};
export const hm = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
};
export const addMin = (hhmm, min) => {
  const [h, m] = String(hhmm || "00:00")
    .split(":")
    .map(Number);
  const t = (h * 60 + m + min) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const daysText = (days = []) => {
  if (days.length === 7) return "Daily";
  const s = [...days].sort().join(",");
  if (s === "1,2,3,4,5") return "Mon–Fri";
  if (s === "6,7") return "Weekends";
  return days.map((d) => DAYS[d - 1]).join(" ");
};
