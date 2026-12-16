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
