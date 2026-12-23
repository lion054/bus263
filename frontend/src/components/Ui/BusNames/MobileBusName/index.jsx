import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { arrivalMin, dayShift, fmtDur, hhmm, minutesOf } from "../../BusFilters";
import StopList from "../StopList";
import { OperatorBrand } from "../../../../lib/operators";
import { busType } from "../../../../helpers.js";
import BusPhoto from "../../BusPhoto/BusPhoto.jsx";
import BusSeat from "../../BusSeat/index.jsx";
import Reviews from "../../Reviews/index.jsx";
import BookingPolicies from "../../BookingPolicies";

const short = (n) => String(n || "").split(",")[0];
const LOW_SEATS = 15;

/* Phone bus card: times and price first, one tap to choose seats in a full-screen sheet. */
const MobileBusName = ({ tripData, fleet, setRoundCheck, setFirstJourneyDateCheck, badges = [] }) => {
  const { webSettingData } = useSelector((state) => state.busLists);
  const [seatsOpen, setSeatsOpen] = useState(false);
  const [info, setInfo] = useState(null); // null | "stops" | "photos" | "reviews" | "policies"
  const [photos, setPhotos] = useState(null);

  const stops = Array.isArray(tripData?.stops) ? tripData.stops : [];
  const from = short(stops[0]?.name);
  const to = short(stops[stops.length - 1]?.name);
  const via = Math.max(0, stops.length - 2);
  const seats = Number(tripData?.available_seat);
  const sym = webSettingData?.currency_symbol || "$";
  const rating = Number(tripData?.rating);
  const dep = hhmm(minutesOf(tripData?.start_time));
  const arr = hhmm(arrivalMin(tripData));
  const plus = dayShift(tripData);
  const kind = busType(fleet, tripData?.fleet_id);

  useEffect(() => {
    if (info !== "photos" || photos) return;
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/vehicles/${tripData.vehicle_id}`)
      .then((r) => r.json())
      .then((d) => setPhotos(d.data))
      .catch(() => setPhotos({}));
  }, [info, photos, tripData.vehicle_id]);

  // the seat sheet owns the screen: no page scroll behind it, back button closes it
  useEffect(() => {
    if (!seatsOpen) return undefined;
    document.body.classList.add("m-noscroll");
    const onKey = (e) => e.key === "Escape" && setSeatsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("m-noscroll");
      window.removeEventListener("keydown", onKey);
    };
  }, [seatsOpen]);

  const openSeats = () => {
    setRoundCheck(true);
    setSeatsOpen(true);
  };

  return (
    <div className={`m-rc${info ? " is-info" : ""}`}>
      <article className="m-rc__card" onClick={openSeats} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" ? openSeats() : null)} aria-label={`${tripData?.company_name}, ${dep} to ${arr}, ${sym}${Number(tripData?.adult_fair || 0).toFixed(0)}. Choose seats`}>
        {badges.length > 0 && (
          <div className="m-rc__badges">
            {badges.map((b) => (
              <span key={b} className={`m-rc__badge is-${b.toLowerCase()}`}>
                {b}
              </span>
            ))}
          </div>
        )}
        <div className="m-rc__main">
          <div className="m-rc__times">
            <div className="m-rc__t">
              <b>{dep}</b>
              <span>{from}</span>
            </div>
            <div className="m-rc__line">
              <em>{fmtDur(tripData?.journey_hour)}</em>
              <i aria-hidden="true" />
              <small>{via ? `${via} stop${via > 1 ? "s" : ""}` : "Direct"}</small>
            </div>
            <div className="m-rc__t is-end">
              <b>
                {arr}
                {plus > 0 && <sup>+{plus}</sup>}
              </b>
              <span>{to}</span>
            </div>
          </div>
          <div className="m-rc__price">
            <b>
              {sym}
              {Number(tripData?.adult_fair || 0).toFixed(0)}
            </b>
            <small>per adult</small>
          </div>
        </div>
        <footer className="m-rc__foot">
          <OperatorBrand company={tripData?.company_name} size="sm" showName={false} />
          <span className="m-rc__op">
            <b>{tripData?.company_name}</b>
            <small>
              {kind || "Coach"}
              {rating > 0 ? ` · ★ ${rating.toFixed(1)}` : ""}
            </small>
          </span>
          {Number.isFinite(seats) && seats <= LOW_SEATS && <span className="m-rc__low">{seats} left</span>}
          <button
            type="button"
            className="m-rc__more"
            aria-expanded={!!info}
            onClick={(e) => {
              e.stopPropagation();
              setInfo(info ? null : "stops");
            }}
          >
            {info ? "Less" : "Details"}
          </button>
        </footer>
      </article>

      {info && (
        <div className="m-rc__info">
          <div className="m-rc__tabs" role="tablist">
            {[
              ["stops", "Stops"],
              ["photos", "Photos"],
              ["reviews", "Reviews"],
              ["policies", "Policies"],
            ].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={info === k} className={info === k ? "is-on" : ""} onClick={() => setInfo(k)}>
                {l}
              </button>
            ))}
          </div>
          {info === "stops" && <StopList stops={stops} vertical />}
          {info === "photos" && (photos ? <BusPhoto singleBusPhoto={photos.allimg} /> : <p className="m-mb__loading">Loading photos…</p>)}
          {info === "reviews" && <Reviews id={tripData?.subtripId} webSettingData={webSettingData} />}
          {info === "policies" && <BookingPolicies />}
        </div>
      )}

      {seatsOpen && (
        <div className="m-seatsheet" role="dialog" aria-modal="true" aria-label="Choose your seats">
          <header className="m-seatsheet__head">
            <button type="button" className="m-seatsheet__back" onClick={() => setSeatsOpen(false)} aria-label="Back to results">
              ‹
            </button>
            <div>
              <b>Choose your seats</b>
              <span>
                {tripData?.company_name} · {dep} → {arr}
                {plus > 0 ? ` +${plus}` : ""} · {sym}
                {Number(tripData?.adult_fair || 0).toFixed(0)}
              </span>
            </div>
          </header>
          <div className="m-seatsheet__body">
            <BusSeat setFirstJourneyDateCheck={setFirstJourneyDateCheck} tripData={tripData} />
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileBusName;
