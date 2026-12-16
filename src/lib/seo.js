// Per-route <title>, description, canonical, Open Graph and Twitter tags for the SPA.
// index.html carries the same defaults for crawlers that don't run JavaScript.

// The same site is served on two domains: bus.co.zw (local, Zimbabwe) and bus263.com (regional).
// Each page points its canonical at the domain it was opened on, and both are linked as
// hreflang alternates so search engines show the local one in Zimbabwe and the regional one elsewhere.
export const DOMAINS = { local: "https://bus.co.zw", regional: "https://bus263.com" };
const onDomain = () => {
  const host = (typeof window !== "undefined" ? window.location.hostname : "").replace(/^www\./, "");
  return Object.values(DOMAINS).find((d) => d.endsWith("//" + host));
};
export const SITE_URL = (onDomain() || process.env.REACT_APP_SITE_URL || DOMAINS.local).replace(/\/$/, "");
export const SITE_NAME = "Bus";
const DEFAULT_DESC =
  "Book bus tickets, trains, car hire with or without a chauffeur, city bus passes and flights in one place. Compare departures, pick your seat and get an instant e-ticket.";

const ROUTES = {
  "/": { title: "Bus tickets, trains, car hire & flights", description: DEFAULT_DESC, full: true },
  "/booking": { title: "Choose your bus", description: "Compare departure times, seats and fares, then pick your seat.", noindex: true },
  "/connections": { title: "Connecting buses", description: "Two-bus trips with a change, when no single bus goes the whole way.", noindex: true },
  "/cars": { title: "Car hire with or without a chauffeur", description: "Rent a car, self-drive or with a chauffeur. Airport and city pick-ups, one-way drop-offs and clear prices." },
  "/trains": { title: "Train tickets", description: "Train tickets with timetables, economy and sleeper fares. Search a route and pick your class." },
  "/passes": { title: "Monthly and weekly bus passes", description: "Commuter bus passes with unlimited city rides, monthly or weekly, on your phone." },
  "/track-request": { title: "Track your request", description: "Check the status of your car hire, train, pass or flight request." },
  "/blog": { title: "Travel guides and news", description: "Travel tips, route news and guides for bus, train and road travellers." },
  "/work": { title: "How it works", description: "How to book bus tickets, trains and car hire with Bus." },
  "/about": { title: "About us", description: "Bus is a booking platform for buses, trains, car hire, passes and flights." },
  "/faq": { title: "Frequently asked questions", description: "Answers about booking, payments, refunds and travel with Bus." },
  "/ticket-tracking": { title: "Track your ticket", description: "Find your bus ticket with your ticket number." },
  "/privacy": { title: "Privacy policy" },
  "/terms-and-condition": { title: "Terms and conditions" },
  "/refund-policy": { title: "Refund policy" },
  "/login": { title: "Log in", noindex: true },
  "/signup": { title: "Create an account", noindex: true },
  "/forgotpassword": { title: "Reset your password", noindex: true },
  "/checkout": { title: "Checkout", noindex: true },
  "/tickets": { title: "My tickets", noindex: true },
};

const setMeta = (attr, key, content) => {
  if (content == null) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
};

const setLink = (rel, href) => {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
};

const setAlternate = (hreflang, href) => {
  let el = document.head.querySelector(`link[rel="alternate"][hreflang="${hreflang}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "alternate");
    el.setAttribute("hreflang", hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
};

export function setSeo({ pathname = window.location.pathname, title, description, image, noindex } = {}) {
  const base = ROUTES[pathname] || (pathname.startsWith("/blog/") ? { title: "Blog" } : {});
  const t = title && title !== SITE_NAME ? title : base.title;
  const fullTitle = !t ? `${SITE_NAME} · Bus tickets, trains & car hire` : base.full && !title ? `${SITE_NAME} · ${t}` : `${t} · ${SITE_NAME}`;
  const desc = description || base.description || DEFAULT_DESC;
  const url = SITE_URL + (pathname === "/" ? "/" : pathname);
  const img = image || `${SITE_URL}/og.jpg`;
  const robots = noindex || base.noindex ? "noindex, follow" : "index, follow, max-image-preview:large";

  document.title = fullTitle;
  setMeta("name", "description", desc);
  setMeta("name", "robots", robots);
  setLink("canonical", url);
  const path = pathname === "/" ? "/" : pathname;
  setAlternate("en-zw", DOMAINS.local + path);
  setAlternate("en", DOMAINS.regional + path);
  setAlternate("x-default", DOMAINS.regional + path);
  setMeta("property", "og:title", fullTitle);
  setMeta("property", "og:description", desc);
  setMeta("property", "og:url", url);
  setMeta("property", "og:image", img);
  setMeta("name", "twitter:title", fullTitle);
  setMeta("name", "twitter:description", desc);
  setMeta("name", "twitter:image", img);
}
