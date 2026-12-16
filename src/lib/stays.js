// Stays (hotels, rooms, BnBs) are handed off to partner sites with the search prefilled.
// Set REACT_APP_BOOKING_AID / REACT_APP_AIRBNB_AFFILIATE when the affiliate accounts exist.
import { countryOf } from "./places";

const ymd = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const place = (name) => {
  const city = String(name || "").split(",")[0].trim();
  return { city, country: countryOf(name) };
};

export const bookingUrl = ({ name, checkin, checkout, adults = 2, rooms = 1 }) => {
  const { city, country } = place(name);
  const p = new URLSearchParams({
    ss: `${city}, ${country}`,
    checkin: ymd(checkin),
    checkout: ymd(checkout),
    group_adults: String(adults),
    no_rooms: String(rooms),
    group_children: "0",
  });
  if (process.env.REACT_APP_BOOKING_AID) p.set("aid", process.env.REACT_APP_BOOKING_AID);
  return `https://www.booking.com/searchresults.html?${p}`;
};

export const airbnbUrl = ({ name, checkin, checkout, adults = 2 }) => {
  const { city, country } = place(name);
  const slug = `${city}--${country}`.replace(/\s+/g, "-");
  const p = new URLSearchParams({ checkin: ymd(checkin), checkout: ymd(checkout), adults: String(adults) });
  if (process.env.REACT_APP_AIRBNB_AFFILIATE) p.set("af", process.env.REACT_APP_AIRBNB_AFFILIATE);
  return `https://www.airbnb.com/s/${encodeURIComponent(slug)}/homes?${p}`;
};

export const openStays = (opts, kind = "hotels") => {
  const url = kind === "homes" ? airbnbUrl(opts) : bookingUrl(opts);
  window.open(url, "_blank", "noopener");
};

// Car hire: hand-off to a meta-search partner (override with REACT_APP_CARS_URL, tokens {place} {from} {to}).
export const carsUrl = ({ name, from, to }) => {
  const { city, country } = place(name);
  const tpl = process.env.REACT_APP_CARS_URL || "https://www.kayak.com/cars/{place}/{from}/{to}";
  return tpl
    .replace("{place}", encodeURIComponent(`${city},${country}`).replace(/%2C/g, ","))
    .replace("{from}", ymd(from))
    .replace("{to}", ymd(to));
};
export const openCars = (opts) => window.open(carsUrl(opts), "_blank", "noopener");

// Turn an admin contact number into a wa.me id. Local Zimbabwe numbers (07xx…) get +263.
export const toWhatsApp = (raw) => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `263${d.slice(1)}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
};
