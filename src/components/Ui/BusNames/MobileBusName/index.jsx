import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { fmtDur } from "../../BusFilters";
import StopList from "../StopList";
import { OperatorBrand } from "../../../../lib/operators";
import { busType } from "../../../../helpers.js";
import BusPhoto from "../../BusPhoto/BusPhoto.jsx";
import BusSeat from "../../BusSeat/index.jsx";
import Reviews from "../../Reviews/index.jsx";
import BookingPolicies from "../../BookingPolicies";

const clock = (t) => String(t || "").replace(/^0/, "");
const short = (n) => String(n || "").split(",")[0];

/* Phone bus card: clear times, honest price, one obvious action. */
const MobileBusName = ({ tripData, fleet, setRoundCheck, setFirstJourneyDateCheck }) => {
  const { webSettingData } = useSelector((state) => state.busLists);
  const [panel, setPanel] = useState(null); // "seats" | "photos" | "reviews" | "policies"
  const [showStops, setShowStops] = useState(false);
  const [photos, setPhotos] = useState(null);

  const stops = Array.isArray(tripData?.stops) ? tripData.stops : [];
  const from = short(stops[0]?.name);
  const to = short(stops[stops.length - 1]?.name);
  const via = stops.slice(1, -1).map((s) => short(s.name));
  const seats = Number(tripData?.available_seat);
  const sym = webSettingData?.currency_symbol || "$";
  const rating = Number(tripData?.rating);

  useEffect(() => {
    if (panel !== "photos" || photos) return;
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/vehicles/${tripData.vehicle_id}`)
      .then((r) => r.json())
      .then((d) => setPhotos(d.data))
      .catch(() => setPhotos({}));
  }, [panel, photos, tripData.vehicle_id]);

  const toggle = (p) => {
    if (p === "seats") setRoundCheck(true);
    setPanel((cur) => (cur === p ? null : p));
  };

  return (
    <div className={`m-mb${panel ? " is-open" : ""}`}>
      <article className="m-mb__card">
        <header className="m-mb__top">
          <OperatorBrand company={tripData?.company_name} size="sm" showName={false} />
          <div className="m-mb__op">
            <b>{tripData?.company_name}</b>
            <span>
              {busType(fleet, tripData?.fleet_id) || "Coach"}
              {rating > 0 ? ` · ★ ${rating.toFixed(1)}` : ""}
            </span>
          </div>
          <div className="m-mb__price">
            <b>
              {sym}
              {Number(tripData?.adult_fair || 0).toFixed(0)}
            </b>
            <small>per adult</small>
          </div>
        </header>

        <div className="m-mb__times">
          <div>
            <b>{clock(tripData?.start_time)}</b>
            <span>{from}</span>
          </div>
          <div className="m-mb__dur">
            <i aria-hidden="true" />
            <em>{fmtDur(tripData?.journey_hour)}</em>
            <i aria-hidden="true" />
          </div>
          <div className="m-mb__end">
            <b>{clock(tripData?.end_time)}</b>
            <span>{to}</span>
          </div>
        </div>

        <div className="m-mb__meta">
          {via.length > 0 ? (
            <button type="button" className="m-mb__via" onClick={() => setShowStops((v) => !v)} aria-expanded={showStops}>
              {via.length} stop{via.length > 1 ? "s" : ""} · {via.slice(0, 3).join(", ")}
              {via.length > 3 ? ` +${via.length - 3}` : ""}
              <span aria-hidden="true">{showStops ? "−" : "+"}</span>
            </button>
          ) : (
            <span className="m-mb__via is-direct">Direct</span>
          )}
          {Number.isFinite(seats) && <span className={`m-mb__seats${seats < 10 ? " is-low" : ""}`}>{seats} seats left</span>}
        </div>
        {showStops && <StopList stops={stops} vertical title="Stops" />}

        <div className="m-mb__links">
          <button type="button" className={panel === "photos" ? "is-on" : ""} onClick={() => toggle("photos")}>Photos</button>
          <button type="button" className={panel === "reviews" ? "is-on" : ""} onClick={() => toggle("reviews")}>Reviews</button>
          <button type="button" className={panel === "policies" ? "is-on" : ""} onClick={() => toggle("policies")}>Policies</button>
        </div>
        <button type="button" className="m-mb__cta" onClick={() => toggle("seats")} data-haptic="medium">
          {panel === "seats" ? "Hide seats" : "Select seats"}
        </button>
      </article>

      {panel === "seats" && (
        <div className="m-mb__panel">
          <BusSeat setFirstJourneyDateCheck={setFirstJourneyDateCheck} tripData={tripData} />
        </div>
      )}
      {panel === "photos" && <div className="m-mb__panel">{photos ? <BusPhoto singleBusPhoto={photos.allimg} /> : <p className="m-mb__loading">Loading photos…</p>}</div>}
      {panel === "reviews" && (
        <div className="m-mb__panel">
          <Reviews id={tripData?.subtripId} webSettingData={webSettingData} />
        </div>
      )}
      {panel === "policies" && (
        <div className="m-mb__panel">
          <BookingPolicies />
        </div>
      )}
    </div>
  );
};

export default MobileBusName;
