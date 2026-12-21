/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router";
import ReactSelect from "react-select";
import { toast } from "react-toastify";
import TextField from "../../../bootstrap/TextField";
// import languageData from "../../../lib/lang.config.json";
import { CountrySelect } from "../../../pages/Signup/Signup.styles";
import { ticketTracking } from "../../../redux/action/busAction";
import Payment from "../Payment/index.jsx";
import { PaymentHelper } from "../PaymentGateway/PaymentHelper";
import ReturnTravellerInformation from "../ReturnTravellerInformation";
import SingleTravellerInformation from "../SingleTravellerInformation";
import {
  FirstNameAndNid,
  Nid,
  Passenger,
  Select,
  UserContactWrapper,
} from "../SingleTravellerInformation/singleTravellerInformation.styles";
import {
  Address,
  CityAndZip,
  Country,
  InformationHeader,
  TravelarInformation,
} from "./TravellerInformation.styles.js";

const TravellerInformation = ({
  passengerInformation,
  setPassengerInformation,
  values,
  setValues,
  handleChange,
  isRegesteredUser,
  discountValue,
  setDiscountValue,
  returnAmmount,
  regularAmmount,
  subTripid,
  setLoading,
  token,
  paymentStutas,
  setPaymentStutas,
}) => {
  const { webSettingData, coupon } = useSelector((state) => state.busLists);
  const languageData = useSelector((state) => state.busLists.languageData);
  const fareSummery = useSelector((state) => state.busLists.fareSummery);
  const [countryName, setCountryName] = useState([]);
  const [searchInfo, setSearchInfo] = useState(null);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [paymentGateway, setpaymentGateway] = useState("");
  const [extraPassengers, setExtraPassengers] = useState({});
  const [roundTripPassengers, setRoundTripPassengers] = useState({});
  const [journeyInfo, setJourneyInfo] = useState({});
  const [returnSearchInfo, setReturnSearchInfo] = useState({});
  const [returnFirstJourneyInfo, setReturnFirstJourneyInfo] = useState({});
  const history = useHistory();
  const [isChecked, setIsChecked] = useState(false);
  const [paypalShow, setPaypalShow] = useState(false);
  const [paystackShow, setPaystacklShow] = useState(false);
  const [stripeShow, setStripeShow] = useState(false);
  const [paytmShow, setPaytmShow] = useState(false);
  const [razorpayShow, setRazorpayShow] = useState(false);
  const [sslcommerz, setSslcommerz] = useState(false);
  const [journeyInfoTax, setJourneyInfoTax] = useState(null);
  const [bookingInfoTax, setBookingInfoTax] = useState(null);
  const [singlePaymentGateway, setSinglePaymentGateway] = useState(null);
  const [paymentGatewayNumber, setPaymentGatewayNumber] = useState(null);
  const [isDisabled, setIsDisabled] = useState(false);
  const [userProfileInfo, setUserProfileInfo] = useState({});
  const exceptThisSymbols = ["e", "E", "+", "-", "."];

  const [couponCode, setCouponCode] = useState("");
  useEffect(() => {
    setIsDisabled((prevState) => !prevState);
  }, [userProfileInfo]);

  useEffect(() => {
    setUserProfileInfo(JSON.parse(localStorage.getItem("userProfileInfo")));
  }, [passengerInformation, token]);

  const dispatch = useDispatch();

  const handleOnChange = () => {
    setIsChecked(!isChecked);
  };
  useEffect(() => {
    countryName?.find((item, index) => {
      if (item?.id == webSettingData?.country) {
        setPassengerInformation({
          ...passengerInformation,
          country_id: item?.id,
        });
      }
    });
  }, [countryName]);

  const handleCountryChange = (e) => {
    const { name, value } = e.target;
    setPassengerInformation({
      ...passengerInformation,
      [name]: value,
    });
  };

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/countries`)
      .then((res) => res.json())
      .then((data) => setCountryName(data.data));
  }, []);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/paymethods`)
      .then((res) => res.json())
      .then((data) => {
        setSinglePaymentGateway(data?.data);
        const result = (data?.data || []).find((item) => item?.name === paymentGateway);
        setPaymentGatewayNumber(result?.id || null);
      });
  }, [paymentGateway]);

  const getCountry = () =>
    countryName.findIndex(
      (country) =>
        String(country.id) === String(passengerInformation?.country_id)
    );

  useEffect(() => {
    setSearchInfo(JSON.parse(localStorage.getItem("searchInfo")));
    setBookingInfo(JSON.parse(localStorage.getItem("bookingInfo")));
    setJourneyInfo(JSON.parse(localStorage.getItem("journeyInfo")));
    setReturnSearchInfo(JSON.parse(localStorage.getItem("returnSearchInfo")));
    setReturnFirstJourneyInfo(
      JSON.parse(localStorage.getItem("returnFirstJourneyInfo"))
    );

    setJourneyInfoTax(JSON.parse(localStorage.getItem("journeyInfoTax")));
    setBookingInfoTax(JSON.parse(localStorage.getItem("bookingInfoTax")));
  }, [passengerInformation]);

  useEffect(() => {
    if (coupon) {
      setCouponCode(coupon);
    }
  }, [coupon]);
  useEffect(() => {
    let extraPassengers = [],
      roundTripPassengers = [];

    if (journeyInfo?.isRoundTrip && bookingInfo?.totalseat > 1) {
      for (let i = 0; i < bookingInfo?.totalseat; i++) {
        roundTripPassengers.push({});
      }

      for (let i = 0; i < journeyInfo?.totalseat; i++) {
        extraPassengers.push({});
      }

      setExtraPassengers(extraPassengers);
      setRoundTripPassengers(roundTripPassengers);
    } else {
      for (let i = 0; i < bookingInfo?.totalseat; i++) {
        extraPassengers.push({});
      }
      setExtraPassengers(extraPassengers);
    }
  }, [bookingInfo]);

  let countries = [];
  countryName.map((item) =>
    countries.push({
      value: item.nicename,
      label: item.nicename,
      id: item.id,
    })
  );

  const handleCountry = (selectOption) => {
    setPassengerInformation({
      ...passengerInformation,
      country_id: selectOption.id,
    });
  };

  const showExtraPassengersFields = () => {
    if (
      extraPassengers.length > 1 &&
      extraPassengers.length < webSettingData?.max_ticket + 1
    ) {
      return extraPassengers.slice(1).map((passenger, index) => (
        <div key={index}>
          <br />
          <SingleTravellerInformation
            passengerIndex={index + 2}
            values={values}
            handleChange={handleChange}
          />
        </div>
      ));
    }
  };

  const showExtraRoundTripPassengers = () => {
    if (
      roundTripPassengers.length > 1 &&
      roundTripPassengers.length < webSettingData?.max_ticket + 1
    ) {
      return roundTripPassengers.slice(1).map((passenger, index) => (
        <div key={index}>
          <br />
          <SingleTravellerInformation
            passengerIndex={index + 2}
            values={values}
            handleChange={handleChange}
          />
        </div>
      ));
    }
  };

  // The return block uses the same fields (first2, renid2…) as the passengers above, so only list
  // travellers not already entered there. A connection carries the same people on both buses: none.
  const extraReturnPassengers = () => {
    if (journeyInfo?.connection || !Array.isArray(roundTripPassengers)) return [];
    const shown = Math.max(1, Array.isArray(extraPassengers) ? extraPassengers.length : 1);
    if (roundTripPassengers.length >= webSettingData?.max_ticket + 1) return [];
    return roundTripPassengers.slice(shown).map((_, i) => shown + i + 1);
  };

  const showReturnPassengersFields = () =>
    extraReturnPassengers().map((n) => (
      <div key={n}>
        <br />
        <ReturnTravellerInformation passengerIndex={n} values={values} handleChange={handleChange} />
      </div>
    ));

  const allBookingInformation = {
    totalprice: fareSummery?.grandTotal,
    passengerInformation: passengerInformation,
    values: values,
    setValues: setValues,
    paymentStutas: paymentStutas,
    paymentGateway: paymentGatewayNumber,
    fareSummery: fareSummery,
    searchInfo: searchInfo,
    bookingInfo: bookingInfo,
    journeyInfo: journeyInfo,
    returnSearchInfo: returnSearchInfo,
    returnFirstJourneyInfo: returnFirstJourneyInfo,
    returnAmmount: returnAmmount,
    regularAmmount: regularAmmount,
    discountValue: discountValue?.discount,
    subTripid: subTripid,
    journeyInfoTax: journeyInfoTax,
    bookingInfoTax: bookingInfoTax,
    token: token,
    coupon: couponCode,
  };
  console.log(allBookingInformation);

  const handleTicketTracking = async (id) => {
    const response = await fetch(
      `${process.env.REACT_APP_API_MODULE_DOMAIN}/tickets/bookingid/${id}`
    );
    const result = await response.json();

    if (result?.status === "success") {
      dispatch(ticketTracking(result?.data));
      history.push(`/ticket-tracking?booking_id=${id}`);
      toast.success("success");
    } else {
      toast.error(result.message);
    }
  };

  const handleSubmitPayment = async (paymentStutas) => {
    if (paymentStutas === "Pay Latter") {
      setLoading(true);
      PaymentHelper(allBookingInformation, dispatch, history)
        .then((res) => {
          setLoading(false);
          handleTicketTracking(
            res?.data.length > 0 ? res.data[0].booking_id : res.data.booking_id
          );
        })
        .catch((err) => console.log(err));
    } else {
      setLoading(true);
      PaymentHelper(allBookingInformation, dispatch, history)
        .then((res) => {
          setLoading(false);
          console.log("done");
          // handleTicketTracking(
          //   res?.data.length > 0 ? res.data[1].booking_id : res.data.booking_id
          // );
        })
        .catch((err) => console.log(err));
    }
    // else if (paymentGateway === "paypal") {
    //   setPaypalShow(true);
    //   setPaystacklShow(false);
    //   setStripeShow(false);
    //   setPaytmShow(false);
    //   setRazorpayShow(false);
    //   setSslcommerz(false);
    // } else if (paymentGateway === "paystack") {
    //   setPaystacklShow(true);
    //   setPaypalShow(false);
    //   setStripeShow(false);
    //   setPaytmShow(false);
    //   setRazorpayShow(false);
    //   setSslcommerz(false);
    // } else if (paymentGateway === "stripe") {
    //   setStripeShow(true);
    //   setPaypalShow(false);
    //   setPaystacklShow(false);
    //   setPaytmShow(false);
    //   setRazorpayShow(false);
    //   setSslcommerz(false);
    // } else if (paymentGateway === "paytm") {
    //   setPaytmShow(true);
    //   setRazorpayShow(false);
    //   setStripeShow(false);
    //   setPaypalShow(false);
    //   setPaystacklShow(false);
    //   setSslcommerz(false);
    // } else if (paymentGateway === "razorpay") {
    //   setRazorpayShow(true);
    //   setPaytmShow(false);
    //   setStripeShow(false);
    //   setPaypalShow(false);
    //   setPaystacklShow(false);
    //   setSslcommerz(false);
    // } else if (paymentGateway === "sslcommerz") {
    //   setSslcommerz(true);
    //   setRazorpayShow(false);
    //   setPaytmShow(false);
    //   setStripeShow(false);
    //   setPaypalShow(false);
    //   setPaystacklShow(false);
    // }
  };

  return (
    <TravelarInformation>
      <section className="m-co__card">
      <header className="m-co__head">
        <span className="m-co__step">2</span>
        <div>
          <h2>Passenger details</h2>
          <p>As shown on the ID or passport you'll travel with.</p>
        </div>
      </header>

      <div className="m-co__grid">
        <label className="m-cf m-cf--full">
          <span>Full name <i>*</i></span>
          <input
            type="text"
            autoComplete="name"
            disabled={isDisabled}
            placeholder="e.g. Tendai Moyo"
            value={passengerInformation?.full_name ?? [passengerInformation?.first_name, passengerInformation?.last_name].filter(Boolean).join(" ")}
            onChange={(e) => {
              const full = e.target.value;
              const parts = full.trim().split(/\s+/);
              const last = parts.length > 1 ? parts.pop() : "";
              setPassengerInformation({
                ...passengerInformation,
                full_name: full,
                first_name: parts.join(" "),
                last_name: last,
                gender: "",
                country_id: passengerInformation?.country_id || webSettingData?.country,
              });
            }}
          />
        </label>

        <div className="m-cf">
          <span>ID type</span>
          <div className="m-seg" role="radiogroup" aria-label="ID type">
            {[["Nid", "ID"], ["Passport", "Passport"]].map(([v, l]) => (
              <button
                type="button"
                key={v}
                role="radio"
                aria-checked={(passengerInformation?.id_type || "Nid") === v}
                className={(passengerInformation?.id_type || "Nid") === v ? "is-on" : ""}
                onClick={() => setPassengerInformation({ ...passengerInformation, id_type: v })}
              >{l}</button>
            ))}
          </div>
        </div>

        <label className="m-cf">
          <span>{(passengerInformation?.id_type || "Nid") === "Passport" ? "Passport number" : "ID number"} <i>*</i></span>
          <input
            type="text"
            placeholder={(passengerInformation?.id_type || "Nid") === "Passport" ? "e.g. FN123456" : "e.g. 63-123456A42"}
            value={passengerInformation?.id_number || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, id_number: e.target.value.toUpperCase() })}
          />
        </label>

        <label className="m-cf m-cf--full">
          <span>Home address</span>
          <input
            type="text"
            autoComplete="street-address"
            placeholder="House number, street, suburb, town"
            value={passengerInformation?.address || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, address: e.target.value })}
          />
        </label>
      </div>

      <header className="m-co__sub">
        <h3>Next of kin</h3>
        <p>Who we contact in an emergency. They won't be charged or messaged otherwise.</p>
      </header>
      <div className="m-co__grid">
        <label className="m-cf">
          <span>Full name <i>*</i></span>
          <input
            type="text"
            placeholder="e.g. Rudo Moyo"
            value={passengerInformation?.nok_name || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, nok_name: e.target.value })}
          />
        </label>
        <label className="m-cf">
          <span>Relationship</span>
          <select
            value={passengerInformation?.nok_relationship || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, nok_relationship: e.target.value })}
          >
            <option value="">Choose…</option>
            {["Parent", "Spouse or partner", "Sibling", "Child", "Relative", "Friend", "Other"].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="m-cf m-cf--full">
          <span>Phone number <i>*</i></span>
          <input
            type="tel"
            inputMode="tel"
            placeholder="e.g. +263 77 123 4567"
            value={passengerInformation?.nok_phone || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, nok_phone: e.target.value })}
          />
        </label>
      </div>
      </section>

      {/* end Nationality */}

      {showExtraPassengersFields()}
      {extraReturnPassengers().length > 0 && <InformationHeader>Return Information</InformationHeader>}

      {showReturnPassengersFields()}

      <Payment
        handleSubmitPayment={handleSubmitPayment}
        paymentStutas={paymentStutas}
        setPaymentStutas={setPaymentStutas}
        paymentGateway={paymentGateway}
        setpaymentGateway={setpaymentGateway}
        passengerInformation={passengerInformation}
        allBookingInformation={allBookingInformation}
        setLoading={setLoading}
      />
    </TravelarInformation>
  );
};

export default TravellerInformation;
