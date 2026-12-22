// Google Analytics 4. The Measurement ID (G-…) is set in admin → Mobility → Payments & messages and arrives with
// the mobility config, so it can be changed without a rebuild. Nothing loads until an ID is set.
import { mobilityConfig } from "./mobility";

let id = null;
let ready = null;
const queue = [];

const gtag = (...args) => {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(args);
};

export const initAnalytics = () => {
  if (ready) return ready;
  ready = mobilityConfig()
    .then((c) => {
      if (!c?.ga_id || !/^G-[A-Z0-9]{4,15}$/.test(c.ga_id)) return false;
      id = c.ga_id;
      window.gtag = function () {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      // page views are sent by trackPage on every route change (single-page app)
      window.gtag("config", id, { send_page_view: false });
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      document.head.appendChild(s);
      queue.splice(0).forEach((a) => window.gtag(...a));
      return true;
    })
    .catch(() => false);
  return ready;
};

const send = (...args) => {
  if (id && window.gtag) window.gtag(...args);
  else if (!ready || id === null) queue.length < 50 && queue.push(args);
};

let lastPage = null;
export const trackPage = (path) => {
  if (path === lastPage) return; // the same page again (redirects, hash changes): one view
  lastPage = path;
  send("event", "page_view", { page_path: path, page_location: window.location.href, page_title: document.title });
};

// GA4 recommended events: https://developers.google.com/analytics/devguides/collection/ga4/reference/events
export const trackEvent = (name, params = {}) => send("event", name, params);

export { gtag };
