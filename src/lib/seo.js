// Per-route <title>, description, canonical, Open Graph and Twitter tags for the SPA.
// index.html carries the same defaults for crawlers that don't run JavaScript.

export const SITE_URL = (process.env.REACT_APP_SITE_URL || "https://bus.co.zw").replace(/\/$/, "");
export const SITE_NAME = "Bus";
const DEFAULT_DESC =
  "Book bus tickets, trains, car hire with or without a chauffeur, city bus passes and flights across Zimbabwe and the SADC region. Victoria Falls, Harare, Bulawayo, Johannesburg and more.";

const ROUTES = {
  "/": { title: "Bus tickets, trains, car hire & flights in Zimbabwe and SADC", description: DEFAULT_DESC, full: true },
  "/booking": { title: "Choose your bus", description: "Compare departure times, seats and fares, then pick your seat.", noindex: true },
  "/connections": { title: "Connecting buses", description: "Two-bus trips with a change, when no single bus goes the whole way.", noindex: true },
  "/cars": { title: "Car hire with or without a chauffeur", description: "Rent a car in Harare, Bulawayo, Victoria Falls or Johannesburg. Self-drive or with a chauffeur, one-way drop-offs, clear prices." },
  "/trains": { title: "Train tickets", description: "Night trains between Harare, Bulawayo, Mutare and Victoria Falls, plus Johannesburg–Cape Town. Economy and sleeper fares." },
  "/passes": { title: "Monthly and weekly bus passes", description: "Commuter bus passes for Harare, Bulawayo, Mutare and Gweru. Unlimited city rides, monthly or weekly." },
  "/track-request": { title: "Track your request", description: "Check the status of your car hire, train, pass or flight request." },
  "/blog": { title: "Travel guides and news", description: "Travel tips and route news for Zimbabwe and the SADC region." },
  "/work": { title: "How it works", description: "How to book bus tickets, trains and car hire with Bus." },
  "/about": { title: "About us", description: "Bus is a Zimbabwe-based booking platform for buses, trains, car hire and passes." },
  "/faq": { title: "Frequently asked questions", description: "Answers about booking, payments, refunds and travel with Bus." },
  "/contact-us": { title: "Contact us", description: "Call +263 77 774 9798 or email sales@bus.co.zw. We're here every day." },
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

export function setSeo({ pathname = window.location.pathname, title, description, image, noindex } = {}) {
  const base = ROUTES[pathname] || (pathname.startsWith("/blog/") ? { title: "Blog" } : {});
  const t = title && title !== SITE_NAME ? title : base.title;
  const fullTitle = !t ? `${SITE_NAME} · Zimbabwe & SADC travel` : base.full && !title ? `${SITE_NAME} · ${t}` : `${t} · ${SITE_NAME}`;
  const desc = description || base.description || DEFAULT_DESC;
  const url = SITE_URL + (pathname === "/" ? "/" : pathname);
  const img = image || `${SITE_URL}/og.jpg`;
  const robots = noindex || base.noindex ? "noindex, follow" : "index, follow, max-image-preview:large";

  document.title = fullTitle;
  setMeta("name", "description", desc);
  setMeta("name", "robots", robots);
  setLink("canonical", url);
  setMeta("property", "og:title", fullTitle);
  setMeta("property", "og:description", desc);
  setMeta("property", "og:url", url);
  setMeta("property", "og:image", img);
  setMeta("name", "twitter:title", fullTitle);
  setMeta("name", "twitter:description", desc);
  setMeta("name", "twitter:image", img);
}
