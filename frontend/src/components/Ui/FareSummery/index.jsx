import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import { updateFareSummery } from "../../../redux/action/busAction";
import { DepositNotice } from "../ExtrasSummary";
import { getExtras, onExtras, removeExtra } from "../../../lib/tripExtras";
import { mobilityConfig, withPayFee } from "../../../lib/mobility";
import { Summary } from "./FareSummery.styles";

const FareSummery = ({ discountValue, subTripid, setSubtripid }) => {
  const dispatch = useDispatch();

  const { webSettingData } = useSelector((state) => state.busLists);
  const [taxApi, setTaxApi] = useState([]);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [journeyInfo, setJourneyInfo] = useState(null);
  const [discount, setDiscount] = useState(null);
  const [extras, setExtras] = useState(getExtras);
  const [feePct, setFeePct] = useState(0);
  const [why, setWhy] = useState(null);
  useEffect(() => onExtras(() => setExtras(getExtras())), []);
  useEffect(() => {
    mobilityConfig()
      .then((c) => setFeePct(Number(c?.pay_fee_pct) || 0))
      .catch(() => {});
  }, []);
  // const [languageData, setLanguageData] = useState();

  useEffect(() => {
    setJourneyInfo(JSON.parse(localStorage.getItem("journeyInfo")));
    setBookingInfo(JSON.parse(localStorage.getItem("bookingInfo")));

    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/taxs`)
      .then((res) => res.json())
      .then((data) => {
        setTaxApi(data);
      });
  }, []);

  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  useEffect(() => {
    setDiscount(JSON.parse(localStorage.getItem("discount")));
  }, [discountValue, subTripid]);

  const taxReturn = (taxAmount) => {
    taxAmount = Number(taxAmount) + Number(bookingInfo?.luggageInfo?.luggageCost);

    let value = 0;
    for (let i = 0; i < taxApi?.data?.length; i++) {
      value = value + (taxApi?.data[i]?.value * taxAmount) / 100;
    }

    return isNaN(value) ? 0 : value;
  };
  const tax = (taxAmount) => {
    let luggageCost = 0;
    if (journeyInfo?.isRoundTrip) {
      luggageCost = journeyInfo?.luggageInfo?.luggageCost;
    } else {
      luggageCost = bookingInfo?.luggageInfo?.luggageCost;
    }
    taxAmount = Number(taxAmount) + Number(luggageCost);

    let value = 0;
    for (let i = 0; i < taxApi?.data?.length; i++) {
      value = value + (taxApi?.data[i]?.value * taxAmount) / 100;
    }

    return isNaN(value) ? 0 : value;
  };

  const rawGrandTotalAmount = () => {
    const luggageFare = journeyInfo?.isRoundTrip ? journeyInfo?.luggageInfo?.luggageCost : bookingInfo?.luggageInfo?.luggageCost;

    const luggageFareReturn = journeyInfo?.isRoundTrip ? bookingInfo?.luggageInfo?.luggageCost : 0;

    if (taxApi?.data) {
      if (taxApi?.tax_type == "exclusive") {
        const totalReturnTicketFare =
          Number(taxReturn(journeyInfo?.isRoundTrip ? bookingInfo?.totalprice || 0 : 0)) + Number(journeyInfo?.isRoundTrip ? Number(bookingInfo?.totalprice) + Number(luggageFareReturn) : 0);
        const totalAmount =
          Number(tax(journeyInfo?.isRoundTrip ? journeyInfo?.totalprice : bookingInfo?.totalprice)) +
          Number(journeyInfo?.isRoundTrip ? Number(journeyInfo.totalprice) + Number(luggageFare) : Number(bookingInfo?.totalprice) + Number(luggageFare));

        if (journeyInfo?.isRoundTrip) {
          return Number(totalAmount) + Number(totalReturnTicketFare);
        } else {
          return Number(totalAmount);
        }
      } else {
        const totalAmount = Number(bookingInfo?.totalprice ? bookingInfo?.totalprice : 0);
        // 100
        const totalReturnTicketFare = Number(journeyInfo?.totalprice ? journeyInfo?.totalprice : 0);
        // 200

        if (journeyInfo) {
          return Number(totalAmount + totalReturnTicketFare);
        } else {
          return Number(bookingInfo?.totalprice ? totalAmount : 0);
        }
      }
    }
  };

  // Never show NaN: with no tax configured fall back to fare + luggage.
  const getGrandTotalAmount = () => {
    const v = Number(rawGrandTotalAmount());
    if (Number.isFinite(v) && v > 0) return Number(v.toFixed(2));
    const leg = (x) => (x ? Number(x.totalprice || 0) + Number(x?.luggageInfo?.luggageCost || 0) : 0);
    return Number((leg(bookingInfo) + (journeyInfo?.isRoundTrip ? leg(journeyInfo) : 0)).toFixed(2));
  };

  // totals include the Bus booking fee; show fares without it and the fee on its own line
  const fareOnly = (x) => Number(x?.totalprice || 0) - Number(x?.booking_fee || 0);
  const feeTotal = Number(bookingInfo?.booking_fee || 0) + (journeyInfo?.isRoundTrip ? Number(journeyInfo?.booking_fee || 0) : 0);

  const isRoundTrip = journeyInfo?.isRoundTrip;
  const getGrandTotalAmountOneWay = () => {
    // Use the appropriate data based on isRoundTrip
    const data = isRoundTrip ? journeyInfo : bookingInfo;

    // Calculate luggage fare
    const luggageFare = data?.luggageInfo?.luggageCost || 0;

    // Check if taxApi data is available
    if (taxApi?.data) {
      if (taxApi.tax_type === "exclusive") {
        const totalAmount = Number(tax(data?.totalprice)) + Number(data?.totalprice ? Number(data.totalprice) + luggageFare : 0);

        // If it's a round trip, include the return fare from journeyInfo

        return Number(totalAmount);
      } else {
        const totalAmount = Number(data?.totalprice || 0);
        return totalAmount;
      }
    }

    return 0; // Return 0 if no tax data is available
  };

  const getRoundTripGrandTotalAmount = () => {
    const luggageFare = bookingInfo?.luggageInfo?.luggageCost || 0;

    if (taxApi?.data) {
      if (taxApi.tax_type === "exclusive") {
        const totalAmount = Number(tax(bookingInfo?.totalprice)) + Number(bookingInfo?.totalprice ? Number(bookingInfo.totalprice) + luggageFare : 0);
        // Assuming journeyInfo is available for round-trip return fare calculation

        return Number(totalAmount);
      } else {
        const totalAmount = Number(bookingInfo?.totalprice || 0);

        return Number(totalAmount);
      }
    }
    return 0; // Return 0 if no tax data is available
  };

  useEffect(() => {
    const fareSummery = {
      tax: Number(tax(bookingInfo?.totalprice) + tax(journeyInfo?.totalprice)),
      grandTotalOneWay: getGrandTotalAmountOneWay() - Number(discount?.discount ? discount?.discount : 0),
      grandTotalRound: getRoundTripGrandTotalAmount() - Number(discount?.discount ? discount?.discount : 0),
      grandTotal: getGrandTotalAmount() - Number(discount?.discount ? discount?.discount : 0),
    };

    dispatch(updateFareSummery(fareSummery));
  }, [taxApi, discountValue, discount?.discount]);

  // start taxpercentage
  useEffect(() => {
    const singleTax = (ammount) => {
      let taxId = [];
      let taxvalue = [];

      for (let i = 0; i < taxApi?.data?.length; i++) {
        taxId.push(taxApi?.data[i]?.id);
        taxvalue.push((taxApi?.data[i]?.value * ammount) / 100);
      }

      return `${taxId}-${taxvalue}`;
    };

    if (journeyInfo?.isRoundTrip && bookingInfo) {
      const single = singleTax(journeyInfo?.totalprice);
      const double = singleTax(bookingInfo?.totalprice);
      const singleId = single.split("-")[0];
      const singleValue = single.split("-")[1];
      const doubleId = double.split("-")[0];
      const doubleValue = double.split("-")[1];

      const taxPercentage = {
        singleId: singleId,
        singleValue: singleValue,
        doubleId: doubleId,
        doubleValue: doubleValue,
      };
    } else if (!journeyInfo?.isRoundTrip && bookingInfo) {
      const single = singleTax(bookingInfo?.totalprice);
      const singleId = single.split("-")[0];
      const singleValue = single.split("-")[1];

      const taxPercentage = {
        singleId: singleId,
        singleValue: singleValue,
      };
    }
  }, [bookingInfo, journeyInfo, taxApi?.data]);
  // end taxpercentage

  // test start
  useEffect(() => {
    setSubtripid(JSON.parse(localStorage.getItem("subtripId")));

    const bookingInfoTax = tax(bookingInfo?.grandtotal);
    const journeyInfoTax = tax(journeyInfo?.grandtotal);

    localStorage.setItem("bookingInfoTax", JSON.stringify(bookingInfoTax));
    localStorage.setItem("journeyInfoTax", JSON.stringify(journeyInfoTax));

    // luggage cost
    const luggageFare = bookingInfo?.luggageInfo?.luggageCost;
    const luggageFareReturn = journeyInfo?.luggageInfo?.luggageCost;

    if (taxApi?.tax_type === "exclusive") {
      if (journeyInfo?.isRoundTrip) {
        // calculation for round trip
        const regularTotalAmmount = Number(journeyInfo?.grandtotal) + Number(journeyInfoTax);

        const returnTotalAmmount = Number(bookingInfo?.grandtotal) + Number(bookingInfoTax) + luggageFareReturn;

        localStorage.setItem("regular", JSON.stringify(regularTotalAmmount));
        localStorage.setItem("return", JSON.stringify(returnTotalAmmount));

        if (subTripid === journeyInfo?.subtripId && discount?.discount) {
          let newAmount = Number(regularTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(regularTotalAmmount)) {
            newAmount = regularTotalAmmount;
          }

          localStorage.setItem("regular", JSON.stringify(newAmount));
        }

        if (subTripid === bookingInfo?.subtripId && discount?.discount) {
          let newAmount = Number(returnTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(returnTotalAmmount)) {
            newAmount = returnTotalAmmount;
          }

          localStorage.setItem("return", JSON.stringify(newAmount));
        }
      }

      if (!journeyInfo?.isRoundTrip) {
        const discountObj = JSON.parse(localStorage.getItem("discount"));

        const cutDiscount = Number(bookingInfo?.grandtotal) - Number(discountObj?.discount ? Number(discountObj.discount) : 0);

        const returnTotalAmmount = cutDiscount + Number(bookingInfoTax) + luggageFare;
        localStorage.setItem("return", JSON.stringify(returnTotalAmmount));

        if (subTripid === bookingInfo?.subtripId && discount?.discount) {
          let newAmount = Number(returnTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(returnTotalAmmount)) {
            newAmount = returnTotalAmmount;
          }

          localStorage.setItem("return", JSON.stringify(newAmount));
        }
      }
    } else {
      if (journeyInfo?.isRoundTrip) {
        const regularTotalAmmount = Number(journeyInfo?.grandtotal);
        const returnTotalAmmount = Number(bookingInfo?.grandtotal);

        localStorage.setItem("regular", JSON.stringify(regularTotalAmmount));
        localStorage.setItem("return", JSON.stringify(returnTotalAmmount));

        if (subTripid === journeyInfo?.subtripId && discount?.discount) {
          let newAmount = Number(regularTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(regularTotalAmmount)) {
            newAmount = regularTotalAmmount;
          }

          localStorage.setItem("regular", JSON.stringify(newAmount));
        }
        if (subTripid === bookingInfo?.subtripId && discount?.discount) {
          let newAmount = Number(returnTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(returnTotalAmmount)) {
            newAmount = returnTotalAmmount;
          }

          localStorage.setItem("return", JSON.stringify(newAmount));
        }
      }

      if (!journeyInfo?.isRoundTrip) {
        const returnTotalAmmount = Number(bookingInfo?.grandtotal);

        localStorage.setItem("return", JSON.stringify(returnTotalAmmount));

        if (subTripid === bookingInfo?.subtripId && discount?.discount) {
          let newAmount = Number(returnTotalAmmount) - Number(discount?.discount);

          if (newAmount > Number(returnTotalAmmount)) {
            newAmount = returnTotalAmmount;
          }

          localStorage.setItem("return", JSON.stringify(newAmount));
        }
      }
    }
  }, [bookingInfo, journeyInfo, discountValue, subTripid, taxApi?.tax_type]);
  // test end

  // ---- Price details, Airbnb style: what each part costs, every fee named, one total ----
  const sym = webSettingData?.currency_symbol || "$";
  const cur = webSettingData?.currency_code || "USD";
  const m = (v) => `${sym}${Number(v || 0).toFixed(2)}`;
  const round = !!journeyInfo?.isRoundTrip;
  const conn = !!journeyInfo?.connection;
  const legs = (round ? [journeyInfo, bookingInfo] : [bookingInfo]).filter(Boolean);
  const paxText = (x) => {
    const n = (k) => Number(x?.[k] || 0);
    const bits = [];
    if (n("aseat")) bits.push(`${n("aseat")} adult${n("aseat") > 1 ? "s" : ""}`);
    if (n("cseat")) bits.push(`${n("cseat")} child${n("cseat") > 1 ? "ren" : ""}`);
    if (n("spseat")) bits.push(`${n("spseat")} special`);
    return bits.join(", ") || "1 adult";
  };
  const legLabel = (i) => (conn ? `Bus ${i + 1}` : round ? (i === 0 ? "Outbound" : "Return") : "");
  const fareRow = (x, i) => {
    const fare = fareOnly(x);
    const only = !Number(x?.cseat || 0) && !Number(x?.spseat || 0) && Number(x?.aseat || 0) > 0;
    const n = Number(x?.aseat || 1);
    const what = only ? `${m(fare / n)} × ${paxText(x)}` : `Bus fare · ${paxText(x)}`;
    return { key: `leg${i}`, label: legLabel(i) ? `${legLabel(i)}: ${what}` : what, amount: fare };
  };
  const luggage = legs.reduce((a, x) => a + Number(x?.luggageInfo?.luggageCost || 0), 0);
  const taxes = taxApi?.tax_type === "exclusive" ? tax(round ? journeyInfo?.totalprice : bookingInfo?.totalprice) + (round ? taxReturn(bookingInfo?.totalprice) : 0) : 0;
  const busGross = Number(getGrandTotalAmount() || 0);
  const disc = Number(discount?.discount || 0);
  const busNet = Math.max(0, busGross - disc);
  const rows = legs.map(fareRow);
  // fold rounding into the last fare line so the lines always add up to the total
  const shown = rows.reduce((a, r) => a + r.amount, 0) + luggage + taxes + feeTotal;
  if (rows.length && Math.abs(busGross - shown) >= 0.005) rows[rows.length - 1].amount += busGross - shown;
  const extrasSum = extras.reduce((a, x) => a + Number(x.amount || 0), 0);
  const subtotal = busNet + extrasSum;
  const payTotal = withPayFee(subtotal, feePct);
  const payFee = Math.round((payTotal - subtotal) * 100) / 100;

  return (
    <Summary className="m-fs m-pd" id="price-details">
      <h3 className="m-pd__title">Price details</h3>
      <ul className="m-pd__list">
        {rows.map((r) => (
          <li key={r.key}>
            <span>{r.label}</span>
            <b>{m(r.amount)}</b>
          </li>
        ))}
        {extras.map((x) => (
          <li key={x.id}>
            <span>
              {x.title}
              <button type="button" className="m-pd__rm" onClick={() => removeExtra(x.id)}>
                Remove
              </button>
            </span>
            <b>{m(x.amount)}</b>
          </li>
        ))}
        {luggage > 0 && (
          <li>
            <span>Extra luggage</span>
            <b>{m(luggage)}</b>
          </li>
        )}
        {taxes > 0 && (
          <li>
            <span>Taxes</span>
            <b>{m(taxes)}</b>
          </li>
        )}
        {feeTotal > 0 && (
          <li>
            <span>
              <button type="button" className="m-pd__info" aria-expanded={why === "fee"} onClick={() => setWhy(why === "fee" ? null : "fee")}>
                Bus263 booking fee
              </button>
              {why === "fee" && <small className="m-pd__why">Helps us run Bus263 and pay the bus company, so you can book a seat online at any time. The bus company gets its full fare.</small>}
            </span>
            <b>{m(feeTotal)}</b>
          </li>
        )}
        {disc > 0 && (
          <li className="is-save">
            <span>Promo discount</span>
            <b>−{m(disc)}</b>
          </li>
        )}
        {payFee > 0 && (
          <li>
            <span>
              <button type="button" className="m-pd__info" aria-expanded={why === "pay"} onClick={() => setWhy(why === "pay" ? null : "pay")}>
                Payment processing
              </button>
              {why === "pay" && <small className="m-pd__why">Charged by our payment provider for EcoCash, OneMoney, InnBucks, Omari and cards ({feePct}%).</small>}
            </span>
            <b>{m(payFee)}</b>
          </li>
        )}
      </ul>
      <div className="m-pd__total">
        <span>Total ({cur})</span>
        <b>{m(payTotal)}</b>
      </div>
      {extras.length > 0 && (
        <a className="m-pd__change" href="/extras">
          Change transfers, passes or car
        </a>
      )}
      <DepositNotice compact />
    </Summary>
  );
};

export default FareSummery;
