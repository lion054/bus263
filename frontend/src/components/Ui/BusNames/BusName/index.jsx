import { useEffect, useState } from "react";
import { OperatorBrand } from "../../../../lib/operators";
import { useSelector } from "react-redux";
import { busType } from "../../../../helpers";
import BookingPolicies from "../../BookingPolicies";
import BusPhoto from "../../BusPhoto/BusPhoto.jsx";
import BusSeat from "../../BusSeat/index.jsx";
import Reviews from "../../Reviews/";
import StopList from "../StopList";
import {
  CardWrapper,
} from "./BusName.styles.js";


const duration = (h) => {
  const mins = Math.round(Number(h || 0) * 60);
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return mm ? `${hh}h ${String(mm).padStart(2, "0")}m` : `${hh}h`;
};
const stopsLabel = (csv) => {
  const n = String(csv || "").split(",").filter(Boolean).length - 2;
  return n > 0 ? `${n} stop${n > 1 ? "s" : ""}` : "Direct";
};
// "CAG Travellers Coaches · 61 seats" style fleet names → "Higer coach · 61 seats"
const fleetLabel = (t) => t || "Coach";

const BusName = ({ tripData, fleet, setRoundCheck,setFirstJourneyDateCheck }) => {
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );

  const [location, setLocation] = useState([]);
  const [singleBusPhoto, setSinglePhoto] = useState([]);
  const [showBusPhoto, setShowBusPhoto] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [showBookingPolicies, setShowBookingPolicies] = useState(false);
  const [showBusSeat, setShowBusSeat] = useState(false);
  // const [languageData, setLanguageData] = useState();

  const pickLocation = location.find(
    (item) => item?.id === tripData?.pick_location_id
  );

  const dropLocation = location.find(
    (item) => item?.id === tripData?.drop_location_id
  );

  useEffect(() => {
    fetch(
      `${process.env.REACT_APP_API_MODULE_DOMAIN}/vehicles/${tripData.vehicle_id}`
    )
      .then((res) => res.json())
      .then((data) => setSinglePhoto(data.data));
  }, []);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`)
      .then((res) => res.json())
      .then((data) => setLocation(data.data));
  }, []);
  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const showPhoto = () => {
    setShowBusPhoto((prevState) => !prevState);
    setShowReview(false);
    setShowBookingPolicies(false);
    setShowBusSeat(false);
  };

  const handleShowReview = () => {
    setShowReview((prevState) => !prevState);
    setShowBusPhoto(false);
    setShowBookingPolicies(false);
    setShowBusSeat(false);
  };

  const handleShowBookingPolicies = () => {
    setShowBookingPolicies((prevState) => !prevState);
    setShowReview(false);
    setShowBusPhoto(false);
    setShowBusSeat(false);
  };
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    // Load existing bookings from localStorage when the component mounts
    const storedBookings = localStorage.getItem("bookingInfo");
    if (storedBookings) {
      setBookings(JSON.parse(storedBookings));
    }
  }, []);
  const showSeat = () => {
    setRoundCheck(true);
    setShowBusSeat((prevState) => !prevState);
    setShowBookingPolicies(false);
    setShowReview(false);
    setShowBusPhoto(false);

    // While show the seats
    const bookingInfo = {
      trip_id: tripData.trip_id,
      subtripId: tripData.subtripId,
      vehicle_id: tripData.vehicle_id,
      cseat: String(tripData.child_seat),
      spseat: String(tripData.special_seat),
    };

    // Update the state with the new booking
    setBookings((prevBookings) => {
      const updatedBookings = bookingInfo;
      // Save the updated bookings to localStorage
      localStorage.setItem("bookingInfo", JSON.stringify(updatedBookings));
      return updatedBookings;
    });

    //  localStorage.setItem("bookingInfo", JSON.stringify(bookingInfo));
  };

  return (
    <CardWrapper>
      <article className={`m-bc${showBusSeat ? " is-open" : ""}`}>
        <div className="m-bc__main">
          <div className="m-bc__op">
            <OperatorBrand company={tripData?.company_name} showName={false} />
            <div className="m-bc__opText">
              <strong>{tripData?.company_name}</strong>
              <span>{fleetLabel(busType(fleet, tripData?.fleet_id))}</span>
            </div>
          </div>

          <div className="m-bc__route">
            <div className="m-bc__pt">
              <b>{tripData?.start_time}</b>
              <span>{pickLocation?.name}</span>
            </div>
            <div className="m-bc__line">
              <span className="m-bc__dur">{duration(tripData?.journey_hour)}</span>
              <i aria-hidden="true" />
              <span className="m-bc__stops">{stopsLabel(tripData?.stoppage)}</span>
            </div>
            <div className="m-bc__pt m-bc__pt--end">
              <b>{tripData?.end_time}</b>
              <span>{dropLocation?.name}</span>
            </div>
          </div>

          <div className="m-bc__buy">
            <div className="m-bc__price">
              <small>per adult</small>
              <b>{webSettingData?.currency_symbol || "$"}{Number(tripData?.adult_fair || 0).toFixed(0)}</b>
            </div>
            <span className={`m-bc__seats${Number(tripData?.available_seat) < 10 ? " is-low" : ""}`}>
              {tripData?.available_seat} seats left
            </span>
            <button type="button" className="m-bc__book" onClick={showSeat}>
              {showBusSeat ? "Hide seats" : "Select seats"}
            </button>
          </div>
        </div>

        <StopList stops={tripData?.stops} />

        <div className="m-bc__foot">
          <span className="m-bc__rating">
            {Number(tripData?.rating) > 0 ? <>★ {tripData.rating}</> : "New on Bus263"}
          </span>
          <nav className="m-bc__tabs" aria-label="Trip details">
            <button type="button" className={showBusPhoto ? "is-on" : ""} onClick={showPhoto}>Bus photos</button>
            <button type="button" className={showReview ? "is-on" : ""} onClick={handleShowReview}>Reviews</button>
            <button type="button" className={showBookingPolicies ? "is-on" : ""} onClick={handleShowBookingPolicies}>Booking policies</button>
            <button type="button" className={showBusSeat ? "is-on" : ""} onClick={showSeat}>Seat map</button>
          </nav>
        </div>
      </article>

      {showBusPhoto && <BusPhoto singleBusPhoto={singleBusPhoto.allimg} />}
      {showReview && (
        <Reviews id={tripData?.subtripId} webSettingData={webSettingData} />
      )}
      {showBookingPolicies && <BookingPolicies />}
      {showBusSeat && <BusSeat setFirstJourneyDateCheck={setFirstJourneyDateCheck} tripData={tripData} />}
    </CardWrapper>
  );
};

export default BusName;
