import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useHistory } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Row from "../../bootstrap/Row";
import Spinner from "../../bootstrap/Spinner";
import Contact from "../../components/Ui/Contact";
import SideBar from "../../components/Ui/SideBar";
import TravellerInformation from "../../components/Ui/TravellerInformation";
import EmptyState from "../../components/Ui/EmptyState";
import CheckoutTrip from "../../components/Ui/CheckoutTrip";
import TripExtras, { atTime } from "../../components/Ui/TripExtras";
import { DepositNotice } from "../../components/Ui/ExtrasSummary";
import { getPlan } from "../../lib/tripExtras";
import checkoutLogo from "../../photo/bus-pav.jpg";
import { trackEvent } from "../../lib/analytics";
import { CheckoutBody, LeftSide, LeftSideHeader, LeftSideWrapper, RightSide, SpinnerWrapper } from "./Checkout.styles.js";

// Round trip (not a connection): where the traveller stays, and from when to when.
const roundTripStay = () => {
  try {
    const out = JSON.parse(localStorage.getItem("journeyInfo") || "null");
    const back = JSON.parse(localStorage.getItem("bookingInfo") || "null");
    const first = JSON.parse(localStorage.getItem("returnFirstJourneyInfo") || "null");
    if (!out?.isRoundTrip || out?.connection || !back || !first?.dropLocation) return null;
    const so = out.summary || {};
    const sb = back.summary || {};
    const dep = atTime(so.date || out.journeydate, so.start || so.boarding?.time);
    let arriveAt = atTime(so.date || out.journeydate, so.dropping?.time || so.end);
    if (arriveAt && dep && arriveAt < dep) arriveAt = new Date(arriveAt.getTime() + 864e5); // overnight bus
    const leaveAt = atTime(sb.date || out.returnDate, sb.boarding?.time || sb.start);
    return { destId: first.dropLocation, arriveAt, leaveAt };
  } catch (e) {
    return null;
  }
};

const Checkout = () => {
  const { webSettingData, languageData } = useSelector((state) => state.busLists);
  const [width, setWidth] = useState();
  const [discountValue, setDiscountValue] = useState(null);
  const [subTripid, setSubtripid] = useState(null);
  const [loading, setLoading] = useState(false);
  // const [languageData, setLanguageData] = useState();

  const [rangeValue, setRangeValue] = useState({
    min: 0,
    max: 100000,
  });
  const [paymentStutas, setPaymentStutas] = useState("");
  const [passengerInformation, setPassengerInformation] = useState({
    address: "",
    city: "",
    country_id: "",
    first_name: "",
    id_number: "",
    id_type: "",
    last_name: "",
    login_email: "",
    login_mobile: "",
    slug: "",
    status: "",
    user_id: "",
    zip_code: "",
  });

  const [isRegesteredUser, setRegesteredUser] = useState(false);
  const [token, setToken] = useState("");
  const [returnAmmount, setReturnAmmount] = useState(null);
  const [regularAmmount, setRegularAmmount] = useState(null);

  const [values, setValues] = useState({
    id_type: "nid",
    mobile_country_code: "",
  });
  const innerWidth = window.innerWidth;

  useEffect(() => {
    trackEvent("begin_checkout", { currency: "USD", items: [{ item_id: "bus", item_name: "Bus ticket", item_category: "bus" }] });
  }, []);

  useEffect(() => {
    setWidth(innerWidth);
  }, [width]);

  useEffect(() => {
    setToken(localStorage.getItem("token"));
  }, [token]);

  useEffect(() => {
    if (token) {
      setTimeout(() => {
        fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/passangers/info`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
          .then((res) => res.json())
          .then((result) => {
            if (result?.status === "success") {
              setPassengerInformation(result?.data);
              localStorage.setItem("userProfileInfo", JSON.stringify(result?.data));
            }
          });
      }, 1000);
    }
  }, [token]);

  useEffect(() => {
    setReturnAmmount(JSON.parse(localStorage.getItem("return")));
    setRegularAmmount(JSON.parse(localStorage.getItem("regular")));
  }, [discountValue, passengerInformation, subTripid]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues({ ...values, [name]: value });
    var ele = document.querySelectorAll("input[type='radio']:checked");
    for (let index = 0; index < ele.length; index++) {
      ele[index].checked = false;
    }
    setPaymentStutas("");
  };

  useEffect(() => {
    localStorage.setItem("passengerInformation", JSON.stringify(passengerInformation));
  }, [passengerInformation]);

  const hasBooking = (() => {
    try {
      return ["bookingInfo", "journeyInfo"].some((k) => {
        const j = JSON.parse(localStorage.getItem(k));
        return !!j && Number(j.grandtotal) > 0;
      });
    } catch (e) {
      return false;
    }
  })();

  if (!hasBooking) {
    return (
      <Layout title="Checkout" userProfileInfo={passengerInformation}>
        <EmptyState
          icon="🎫"
          title="No seats selected yet"
          text="Your checkout is empty. Search for a bus, pick your seats and your trip details will appear here."
          actions={[
            { to: "/", label: "Search buses" },
            { to: "/booking", label: "Back to results" },
          ]}
        />
      </Layout>
    );
  }

  return (
    <Layout title="Checkout" description="This is checkout page" userProfileInfo={passengerInformation}>
      {loading ? (
        <SpinnerWrapper>
          <Spinner />
        </SpinnerWrapper>
      ) : (
        <div className="m-co">
          <div className="m-co__wrap">
            <nav className="m-co__progress" aria-label="Booking progress">
              <span className="is-done">Seats</span>
              {getPlan() !== "bus" && (
                <span className="is-done">
                  <Link to="/extras">Extras</Link>
                </span>
              )}
              <span className="is-now">Details &amp; payment</span>
              <span>E-ticket</span>
            </nav>
            <div className="m-co__layout">
              <div className="m-co__main">
                <div className="m-co__top">
                  <CheckoutTrip />
                  <DepositNotice />
                </div>
                <Contact
                  passengerInformation={passengerInformation}
                  setPassengerInformation={setPassengerInformation}
                  values={values}
                  setValues={setValues}
                  handleChange={handleChange}
                  setRegesteredUser={setRegesteredUser}
                  token={token}
                  paymentStutas={paymentStutas}
                  setPaymentStutas={setPaymentStutas}
                />
                <TravellerInformation
                  isRegesteredUser={isRegesteredUser}
                  setPassengerInformation={setPassengerInformation}
                  passengerInformation={passengerInformation}
                  values={values}
                  setValues={setValues}
                  handleChange={handleChange}
                  discountValue={discountValue}
                  setDiscountValue={setDiscountValue}
                  returnAmmount={returnAmmount}
                  regularAmmount={regularAmmount}
                  subTripid={subTripid}
                  token={token}
                  setLoading={setLoading}
                  paymentStutas={paymentStutas}
                  setPaymentStutas={setPaymentStutas}
                />
                {(() => {
                  const stay = roundTripStay();
                  return stay ? <TripExtras {...stay} newTab /> : null;
                })()}
              </div>
              <aside className="m-co__side">
                <SideBar setRangeValue={setRangeValue} discountValue={discountValue} setDiscountValue={setDiscountValue} subTripid={subTripid} setSubtripid={setSubtripid} />
                <ul className="m-co__trust">
                  <li>Secure, encrypted payment</li>
                  <li>E-ticket sent instantly by email</li>
                  <li>Help on +263 77 774 9798</li>
                </ul>
              </aside>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default Checkout;
