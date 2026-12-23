import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import TextField from "../../../bootstrap/TextField";
import {
  Apply,
  ApplyButton,
  ApplyHeader,
  ApplyWrapper,
  Container,
} from "./PromoCode.styles";
import { setCoupon } from "../../../redux/action/busAction";

const PromoCode = ({ setDiscountValue }) => {
  const { webSettingData } = useSelector(
    (state) => state.busLists
  );
  const [promoCode, setPromoCode] = useState("");
  const [open, setOpen] = useState(false);
  const [journeyDate, setJourneyDate] = useState(null);
  const [journeyInfo, setJourneyInfo] = useState(null);
  const [bookingInfo, setBookingInfo] = useState(null);
  // const [languageData, setLanguageData] = useState();
  const dispatch = useDispatch();
  useEffect(() => {
    setJourneyDate(JSON.parse(localStorage.getItem("searchInfo")));
    setJourneyInfo(JSON.parse(localStorage.getItem("journeyInfo")));
    setBookingInfo(JSON.parse(localStorage.getItem("bookingInfo")));
  }, []);
  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const handleChange = (e) => {
    setPromoCode(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    localStorage.setItem("coupon", JSON.stringify(promoCode));
    dispatch(setCoupon(promoCode));
    if (journeyInfo?.subtripId) {
      const response = await fetch(
        `${process.env.REACT_APP_API_MODULE_DOMAIN}/coupons/validation/${promoCode}/${journeyInfo?.subtripId}/${journeyDate?.returnDate}`
      );
      const result = await response.json();

      if (result?.status === "success") {
        setDiscountValue(result);

        localStorage.setItem("discount", JSON.stringify(result));

        localStorage.setItem(
          "subtripId",
          JSON.stringify(journeyInfo?.subtripId)
        );
      } else {
        const response = await fetch(
          `${process.env.REACT_APP_API_MODULE_DOMAIN}/coupons/validation/${promoCode}/${bookingInfo?.subtripId}/${journeyDate?.journeydate}`
        );

        const result = await response.json();
        setDiscountValue(result);

        localStorage.setItem("discount", JSON.stringify(result));

        localStorage.setItem(
          "subtripId",
          JSON.stringify(bookingInfo?.subtripId)
        );
      }
    } else {
      const response = await fetch(
        `${process.env.REACT_APP_API_MODULE_DOMAIN}/coupons/validation/${promoCode}/${bookingInfo?.subtripId}/${journeyDate?.journeydate}`
      );
      const result = await response.json();
      if (result?.status === "fail") {
        toast.error("Code not valid");
      } else {
        toast.success("Code applied successfully");
      }
      setDiscountValue(result);
      localStorage.setItem("discount", JSON.stringify(result));
      localStorage.setItem("subtripId", JSON.stringify(bookingInfo?.subtripId));
    }
  };

  if (!open) {
    return (
      <button type="button" className="m-promo-link" onClick={() => setOpen(true)}>
        Have a promo code?
      </button>
    );
  }

  return (
    <Container className="m-promo">
      <Apply>
        <ApplyHeader>Promo code</ApplyHeader>
        <form onSubmit={handleSubmit}>
          <ApplyWrapper>
            <TextField id="promo_code" value={promoCode} type="text" onChange={handleChange} placeholder="Enter code" autoFocus />
            <ApplyButton type="submit" btnbgcolor={webSettingData?.buttoncolor} btnbghvcolor={webSettingData?.buttoncolorhover} btntextcolor={webSettingData?.buttontextcolor}>
              Apply
            </ApplyButton>
          </ApplyWrapper>
        </form>
      </Apply>
    </Container>
  );
};

export default PromoCode;
