import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useHistory } from "react-router";
import { toast } from "react-toastify";
import fetchSeatData from "../../../helpers/fetch-seat-data";
// import languageData from "../../../lib/lang.config.json";
import Flutterwave from "../PaymentGateway/Flutterwave";
import NewPayPal from "../PaymentGateway/NewPayPal";
import Paystack from "../PaymentGateway/Paystack";
import Razorpay from "../PaymentGateway/Razorpay";
import SslCommerz from "../PaymentGateway/SslCommerz";
import StripeCheckoutBtn from "../PaymentGateway/StripeCheckoutBtn";
import { ButtonWrapper, CancelButton, Label, PaymentAndButton, PaymentButton, PaymentInput, PaymentMethod, PaymentUl, SinglePayment } from "./Payment.styles";
import { PayPalButtons, PayPalScriptProvider } from "@paypal/react-paypal-js";
import { mobilityConfig, withPayFee } from "../../../lib/mobility";
import { extrasTotal } from "../../../lib/tripExtras";

const Payment = ({ handleSubmitPayment, paymentStutas, setPaymentStutas, paymentGateway, setpaymentGateway, passengerInformation, allBookingInformation, setLoading }) => {
  // payment gateway fee passed on to the customer (Finivex 2%), shown before they pay
  const [feePct, setFeePct] = useState(0);
  useEffect(() => {
    mobilityConfig()
      .then((c) => setFeePct(Number(c?.pay_fee_pct) || 0))
      .catch(() => {});
  }, []);
  const history = useHistory();
  const { webSettingData } = useSelector((state) => state.busLists);
  const languageData = useSelector((state) => state.busLists.languageData);
  const [paymentMethods, setPaymentMethods] = useState(null);
  const [seatsForBooking, setSeatsForBooking] = useState([]);
  const [date, setDate] = useState();
  const [payPalClientId, setPayPalPaymentId] = useState(null);

  const getPaymentMethods = async () => {
    const response = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/paymethods`);
    const result = await response.json();
    if (result?.status === "success") {
      setPaymentMethods(result?.data);
    }
  };

  const getPaypalData = async () => {
    const response = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/paymethods/paypal`);
    const result = await response.json();

    if (result?.status === "success") {
      setPayPalPaymentId(result?.data?.client_id);
    }
  };

  useEffect(() => {
    try {
      getPaymentMethods();
    } catch (error) {
      console.error("paymentMethods", error);
    }
  }, []);

  useEffect(() => {
    getPaypalData();
  }, []);

  const handleCancel = () => {
    history.push("/");

    localStorage.removeItem("bookingInfo");
    localStorage.removeItem("searchInfo");
    localStorage.removeItem("returnFirstJourneyInfo");
    localStorage.removeItem("journeyInfo");
    localStorage.removeItem("discount");
    localStorage.removeItem("regular");
    localStorage.removeItem("return");
    localStorage.removeItem("bookingInfoTax");
    localStorage.removeItem("journeyInfoTax");
    localStorage.removeItem("subtripId");
    localStorage.removeItem("connectionBooking");
  };

  useEffect(() => {
    const searchInfo = JSON.parse(localStorage.getItem("searchInfo"));
    setDate(searchInfo?.journeydate);

    if (allBookingInformation?.bookingInfo?.seatnumbers) {
      const _convertToArray = allBookingInformation?.bookingInfo?.seatnumbers?.split(",");
      setSeatsForBooking(_convertToArray.length ? _convertToArray : [allBookingInformation?.bookingInfo?.seatnumbers]);
    }
  }, []);

  const validateBooking = async () => {
    const p = passengerInformation || {};
    const missing = [
      [p.login_email, "your email address"],
      [p.login_mobile, "your mobile number"],
      [p.first_name, "the passenger's full name"],
      [p.id_number, "the passenger's ID or passport number"],
      [p.nok_name, "a next of kin name"],
      [p.nok_phone, "a next of kin phone number"],
      [paymentGateway, "a payment method"],
    ].find(([v]) => !String(v || "").trim());
    if (missing) {
      toast.error(`Please add ${missing[1]}.`);
      return false;
    }
    if (!validateEmail(p.login_email)) {
      toast.error("Please check your email address.");
      return false;
    }

    if (date && allBookingInformation?.bookingInfo?.subtripId) {
      const result = await fetchSeatData(date, allBookingInformation?.bookingInfo?.subtripId);
      const taken = [];
      const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (node.seat_no && node.isReserved) taken.push(node.seat_no);
        Object.values(node).forEach(walk);
      };
      walk(result?.seatlayout);
      if (seatsForBooking.some((seat) => taken.includes(seat))) {
        toast.error("Sorry, one of your seats was just booked. Please choose another seat.");
        return false;
      }
    }
    return true;
  };

  const handlePay = async () => {
    if (await validateBooking()) handleSubmitPayment("Pay Now");
  };

  const paymentStutasChange = async (e) => {
    // *check seat available or not

    if (date && allBookingInformation?.bookingInfo?.subtripId) {
      const result = await fetchSeatData(date, allBookingInformation?.bookingInfo?.subtripId);

      // Check response data
      if (!result?.seatlayout) {
        toast.error("Something went wrong in data loading!");
      } else {
        // Set in state
        const _seatInfo = result?.seatlayout;

        const isSeatAvailable = [];
        seatsForBooking.forEach((seat) => {
          _seatInfo.forEach((seats) => {
            seats.forEach((item) => {
              if (!item) return;
              if (seat === item?.seat_no && item.isReserved) {
                isSeatAvailable.push(0);
              } else {
                isSeatAvailable.push(1);
              }
            });
          });
        });
        if (isSeatAvailable.includes(0)) {
          toast.error("Your selected seat booked! please try another...");
          return;
        }
      }
    }

    if (!passengerInformation?.login_email) {
      toast("Fill in the contact email");
      return;
    } else if (!passengerInformation?.login_mobile) {
      toast("Fill in the contact mobile");
      return;
    } else if (!passengerInformation?.first_name) {
      toast("Fill in the passenger name");
      return;
    }

    // else if (!passengerInformation?.last_name) {
    //   toast("set all information");
    //   return;
    // } else if (!passengerInformation?.id_number) {
    //   toast("set all information");
    //   return;
    // } else if (!passengerInformation?.zip_code) {
    //   toast("set all information");
    //   return;
    // } else if (!passengerInformation?.city) {
    //   toast("set all information");
    //   return;
    // } else if (!passengerInformation?.address) {
    //   toast("set all information");
    //   return;
    // } else if (!passengerInformation?.country_id) {
    //   toast("set all information");
    //   return;
    // }

    setPaymentStutas(e.target.value);
    setpaymentGateway("");
  };

  const validateEmail = (email) => {
    return String(email)
      .toLowerCase()
      .match(/^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/);
  };

  // One gateway: choose it for the buyer.
  useEffect(() => {
    if (paymentMethods?.length === 1 && !paymentGateway) setpaymentGateway(paymentMethods[0].name);
  }, [paymentMethods, paymentGateway, setpaymentGateway]);

  // Every booking is confirmed by payment: there is no pay-later option.
  useEffect(() => {
    setPaymentStutas("Pay Now");
  }, [passengerInformation, setPaymentStutas]);

  const initPayPal = {
    "client-id": payPalClientId,
    currency: "USD",
    intent: "capture",
  };

  const symbol = webSettingData?.currency_symbol || "$";
  // bus + any transfer, pass or car added on /extras: the server charges them in the same payment
  const amount = Number(allBookingInformation?.totalprice) + extrasTotal();
  const online = paymentGateway === "finivex";
  const payTotal = online ? withPayFee(amount, feePct) : amount;
  const payFee = Math.round((payTotal - amount) * 100) / 100;
  const PAY_LOGO = {
    EcoCash: "/img/pay/ecocash.webp",
    OneMoney: "/img/pay/onemoney.webp",
    SmileCash: "/img/pay/smilecash.webp",
    InnBucks: "/img/pay/innbucks.webp",
    Omari: "/img/pay/omari.webp",
    Visa: "/img/pay/visa.svg",
    Mastercard: "/img/pay/mastercard.svg",
  };
  const METHOD = {
    finivex: {
      label: "Payment method",
      hint: "EcoCash, OneMoney, InnBucks, Omari, Visa, Mastercard",
      badges: ["EcoCash", "Visa", "Mastercard", "InnBucks", "Omari", "OneMoney"],
    },
    stripe: { label: "Card", hint: "Visa, Mastercard, Apple Pay, Google Pay" },
    sslcommerz: { label: "SSLCommerz", hint: "Cards and mobile wallets" },
    paypal: { label: "PayPal", hint: "Pay with your PayPal account" },
    paystack: { label: "Paystack", hint: "Cards and bank transfer" },
    flutterwave: { label: "Flutterwave", hint: "Cards and mobile money" },
    razorpay: { label: "Razorpay", hint: "Cards and UPI" },
  };

  return (
    <section className="m-co__card m-pay">
      <header className="m-co__head">
        <span className="m-co__step">3</span>
        <div>
          <h2>Payment</h2>
          <p>You'll pay on a secure payment page. Your seats are confirmed as soon as payment goes through, and your e-ticket is sent straight away.</p>
        </div>
      </header>

      <div className="m-pay__methods" role="radiogroup" aria-label="Payment method">
        {paymentMethods?.map((item) => {
          const m = METHOD[item.name] || { label: languageData?.[item.name]?.[webSettingData?.language] || item.name, hint: "" };
          const on = paymentGateway === item.name;
          return (
            <label key={item.id} className={`m-pay__method${on ? " is-on" : ""}`}>
              <input
                type="radio"
                name="payment"
                value={item.name}
                checked={on}
                onChange={(e) => {
                  setPaymentStutas("Pay Now");
                  setpaymentGateway(e.target.value);
                }}
              />
              <span className="m-pay__dot" aria-hidden="true" />
              <span className="m-pay__txt">
                <b>{m.label}</b>
                {m.badges ? (
                  <span className="m-pay__badges">
                    {m.badges.map((b) =>
                      PAY_LOGO[b] ? (
                        <em key={b} className="m-pay__logo" title={b}>
                          <img src={PAY_LOGO[b]} alt={b} loading="lazy" />
                        </em>
                      ) : (
                        <em key={b}>{b}</em>
                      ),
                    )}
                  </span>
                ) : (
                  m.hint && <small>{m.hint}</small>
                )}
              </span>
            </label>
          );
        })}
      </div>

      {Number.isFinite(amount) && amount > 0 && (
        <div className="m-pay__total">
          <span>
            Total ({webSettingData?.currency_code || "USD"})
            <a href="#price-details" onClick={(e) => { e.preventDefault(); document.getElementById("price-details")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              {payFee > 0 ? "Includes all fees · price details" : "Price details"}
            </a>
          </span>
          <b>
            {symbol}
            {payTotal.toFixed(2)}
          </b>
        </div>
      )}
      <button type="button" className="m-pay__btn" onClick={handlePay}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        {Number.isFinite(amount) && amount > 0 ? `Pay ${symbol}${payTotal.toFixed(2)} securely` : "Pay securely"}
      </button>
      <p className="m-pay__fine">
        By paying you agree to the{" "}
        <a href="/terms-and-condition" target="_blank" rel="noreferrer">
          terms
        </a>{" "}
        and{" "}
        <a href="/refund-policy" target="_blank" rel="noreferrer">
          refund policy
        </a>
        . Online booking closes 2 hours before departure.
      </p>
      <button type="button" className="m-pay__cancel" onClick={handleCancel}>
        Cancel booking
      </button>
    </section>
  );
};

export default Payment;
