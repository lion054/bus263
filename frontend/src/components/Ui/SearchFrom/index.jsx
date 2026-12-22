import moment from "moment";
import DateRange, { toYmd, fromYmd } from "../DateRange";
import { useEffect, useRef, useState } from "react";
import { getPlan, PLANS, setTripPlan } from "../../../lib/tripExtras";
import { useDispatch, useSelector } from "react-redux";
import { useHistory, useLocation } from "react-router-dom";
// import Select from "react-select";
import { toast } from "react-toastify";
import exchangePhoto from "../../../assets/images/exchange.svg";
import Icon from "../Icon";
import MobilitySearch from "../MobilitySearch";
import { dateForm, getDropLocation, getPicLocation } from "../../../helpers.js";
import { addBusName, regularBookingInformation, SearchInfoStore, updateFareSummery, setJourneyDepartureDate } from "../../../redux/action/busAction.js";
import {
  BookingPageDate,
  BookingPageExchangePhoto,
  BookingPageInnerForm,
  BookingPageJourneyDate,
  BookingPageLocation,
  BookingPageReturnDate,
  BookingPageSearchBtn,
  Calendar,
  DateText,
  Form,
  SearchLocation,
} from "./SearchFrom.styles.js";

const cap = (t = "") => t.charAt(0).toUpperCase() + t.slice(1);
const toOpt = (item) => ({ value: item?.name, label: item?.name, id: item?.id, beyond: !!item?.beyond });

const SearchForm = ({ locationRef, searchInfo, setFilterBus }) => {
  const { webSettingData, languageData, journeyDepartureDate } = useSelector((state) => state.busLists);

  const [location, setLocation] = useState([]);
  const [journeyStartDate, setJourneyStartDate] = useState("");
  const [journeyReturnDate, setJourneyReturnDate] = useState("");
  const history = useHistory();
  const isHome = history?.location?.pathname !== "/";
  const dispatch = useDispatch();

  const reloadSubmit = async (info) => {
    const formData = new FormData();

    formData.append("pick_location_id", info?.pickLocation);
    formData.append("drop_location_id", info?.dropLocation);
    formData.append("journeydate", dateForm(info?.journeydate));
    if (info?.returnDate === "NaN-NaN-NaN") {
      formData.append("returnDate", "");
    } else {
      formData.append("returnDate", dateForm(info?.returnDate));
    }

    const searchInfo = {
      pickLocation: info?.pickLocation,
      dropLocation: info?.dropLocation,
      journeydate: dateForm(journeyStartDate),
      returnDate: dateForm(journeyReturnDate),
    };

    dispatch(SearchInfoStore(searchInfo));

    const response = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`, {
      method: "POST",
      body: formData,
    });
    const result = await response.json();

    if (result.status === "success") {
      dispatch(addBusName(result.data));
      setFilterBus(result.data);
      // history.push("/booking");
    } else {
      dispatch(addBusName(null));
      // toast.error(`${result?.message}`);
    }
  };

  // useEffect(() => {
  //   if (searchInfo?.journeydate) {
  //     setJourneyStartDate(new window.Date(searchInfo?.journeydate));
  //   }

  //   if (searchInfo?.returnDate === 'NaN-NaN-NaN') {
  //   } else if (searchInfo?.returnDate) {
  //     setJourneyReturnDate(new window.Date(searchInfo?.returnDate));
  //   }

  //   if (searchInfo) {
  //     reloadSubmit(searchInfo);
  //   }
  // }, []);

  const startJourneyDateHandler = (date) => {
    setJourneyStartDate(date);
  };

  const returnJourneyDateHandler = (date) => {
    setJourneyReturnDate(date);
  };

  const cursorStyles = {
    option: (styles) => {
      return {
        ...styles,
        cursor: "pointer",
      };
    },
  };

  // Served cities, plus cities beyond the bus network (no bus of their own yet): those open the trip plan map.
  const locationData = async () => {
    const api = process.env.REACT_APP_API_MODULE_DOMAIN;
    const [result, beyond] = await Promise.all([
      fetch(`${api}/locations`).then((r) => r.json()),
      fetch(`${api}/triplist/beyond`)
        .then((r) => r.json())
        .catch(() => null),
    ]);
    const all = [...(result?.data || []), ...(beyond?.data || []).map((b) => ({ ...b, beyond: true }))];
    setLocation(all);
    setPickLocation(all.map(toOpt));
    setDropLocation(all.map(toOpt));
  };
  let locations = [];

  if (Array.isArray(location)) {
    location.forEach((item) => {
      locations.push({
        value: item?.name,
        label: item?.name,
        id: item?.id,
      });
    });
  } else {
    console.error("location is not an array:", location);
  }

  const [values, setValues] = useState({
    drop_location: searchInfo?.dropLocation,
    pick_location: searchInfo?.pickLocation,
  });

  const [pickLocation, setPickLocation] = useState([]);
  const [dropLocation, setDropLocation] = useState([]);

  useEffect(() => {
    setValues({
      ...values,
      drop_location: searchInfo?.dropLocation,
      pick_location: searchInfo?.pickLocation,
    });
  }, [searchInfo]);

  useEffect(() => {
    try {
      locationData();
      return () => {
        setLocation({});
      };
    } catch (error) {
      console.log("searchForm error", error);
    }
  }, []);

  const handleBoardingChange = (selectOption) => {
    setValues({ ...values, pick_location: selectOption.id });

    const searchData = {
      dropLocation: searchInfo?.dropLocation,
      journeydate: searchInfo?.journeydate,
      pickLocation: selectOption.id,
      returnDate: searchInfo?.returnDate,
    };

    localStorage.setItem("searchInfo", JSON.stringify(searchData));

    let updateLoc = [];
    for (var i = 0; i < location.length; i++) {
      if (selectOption.id == location[i]?.id) {
      } else {
        updateLoc.push(toOpt(location[i]));
      }
    }
    setDropLocation(updateLoc);
  };

  const handleDroppingChange = (selectOption) => {
    setValues({ ...values, drop_location: selectOption.id });

    const searchData = {
      dropLocation: selectOption.id,
      journeydate: searchInfo?.journeydate,
      pickLocation: searchInfo?.pickLocation,
      returnDate: searchInfo?.returnDate,
    };

    localStorage.setItem("searchInfo", JSON.stringify(searchData));

    let updateLoc = [];
    for (var i = 0; i < location.length; i++) {
      if (selectOption.id == location[i]?.id) {
      } else {
        updateLoc.push(toOpt(location[i]));
      }
    }
    setPickLocation(updateLoc);
  };

  // "Popular destinations" tiles → prefill "To", bring the search card into view
  useEffect(() => {
    const onPick = (e) => {
      const id = e.detail?.id;
      if (!id) return;
      const all = (Array.isArray(location) ? location : []).map((item) => ({
        value: item?.name,
        label: item?.name,
        id: item?.id,
      }));
      setDropLocation(all);
      setPickLocation(all.filter((o) => String(o.id) !== String(id)));
      setValues((v) => ({
        ...v,
        drop_location: id,
        pick_location: String(v.pick_location) === String(id) ? undefined : v.pick_location,
      }));
      const card = document.getElementById("search");
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.remove("is-flash");
        void card.offsetWidth;
        card.classList.add("is-flash");
        setTimeout(() => locationRef?.current?.focus?.(), 650);
      }
    };
    window.addEventListener("bus:destination", onPick);
    return () => window.removeEventListener("bus:destination", onPick);
  }, [location, locationRef]);

  const [spun, setSpun] = useState(false);
  // search card modes; ?tab=train etc. (header nav) opens a tab directly
  const MODES = ["bus", "flight", "train", "car", "pass"];
  const { search: qs } = useLocation();
  const tabFromUrl = () => {
    const t = new URLSearchParams(qs).get("tab");
    return MODES.includes(t) ? t : null;
  };
  const [mode, setMode] = useState(() => tabFromUrl() || "bus"); // bus | flight | train | car | pass
  useEffect(() => {
    const t = tabFromUrl();
    if (t) {
      setMode(t);
      document.getElementById("search")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs]);
  const mobilityRef = useRef(null);
  const [tripType, setTripType] = useState("one");
  const [directOnly, setDirectOnly] = useState(false);
  // Bus only, Bus + Pass or Bus + Car (car hire comes with return trips)
  const [plan, setPlan] = useState(() => getPlan());
  const chooseTrip = (t) => {
    setTripType(t);
    if (t === "one") setJourneyReturnDate("");
    if (t === "one" && plan === "car") setPlan("bus");
  };
  const choosePlan = (k) => {
    setPlan(k);
    if (k === "car" && tripType !== "round") setTripType("round");
  };
  const handleSwap = () => {
    setSpun((v) => !v);
    const all = (Array.isArray(location) ? location : []).map((item) => ({
      value: item?.name,
      label: item?.name,
      id: item?.id,
    }));
    setPickLocation(all);
    setDropLocation(all);
    setValues((v) => ({
      ...v,
      pick_location: v.drop_location,
      drop_location: v.pick_location,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode !== "bus") return mobilityRef.current?.submit();
    // "Bus + Car" pressed: the results also show cars at the destination for these dates
    // Remove all old local storage data
    dispatch(regularBookingInformation(" "));
    dispatch(updateFareSummery(null));
    localStorage.removeItem("bookingInfo");
    localStorage.removeItem("searchInfo");
    localStorage.removeItem("returnFirstJourneyInfo");
    localStorage.removeItem("journeyInfo");
    localStorage.removeItem("connectionBooking");

    localStorage.removeItem("discount");
    localStorage.removeItem("regular");
    localStorage.removeItem("return");
    localStorage.removeItem("bookingInfoTax");
    localStorage.removeItem("journeyInfoTax");
    localStorage.removeItem("subtripId");
    localStorage.removeItem("passengerInformation");

    // localStorage.clear();

    const formData = new FormData();
    const pickLocation = location.find((item) => item.id === values.pick_location);
    const dropLocation = location.find((item) => item.id === values.drop_location);

    if (!pickLocation?.id && !dropLocation?.id) {
      toast.error("Please select your pick up point and Please select your destination");
      return;
    } else if (pickLocation?.id === dropLocation?.id) {
      toast.error("Boarding point and destination must not be the same");
      return;
    } else if (!pickLocation?.id) {
      toast.error("Please select your pick up point");
      return;
    } else if (!dropLocation?.id) {
      toast.error("Please select your destination");
      return;
    } else if (!journeyStartDate) {
      toast.error("Please select your journey date");
      return;
    }

    formData.append("pick_location_id", pickLocation?.id);
    formData.append("drop_location_id", dropLocation?.id);
    formData.append("journeydate", dateForm(journeyStartDate));

    const searchInfo = {
      pickLocation: pickLocation?.id,
      dropLocation: dropLocation?.id,
      journeydate: dateForm(journeyStartDate),
      returnDate: dateForm(journeyReturnDate),
    };

    dispatch(SearchInfoStore(searchInfo));
    dispatch(setJourneyDepartureDate(journeyStartDate));
    localStorage.setItem("searchInfo", JSON.stringify(searchInfo));
    localStorage.removeItem("busCar");
    setTripPlan(plan);

    // if (searchInfo?.journeydate === searchInfo?.returnDate) {
    //   toast.error("journey date and return date must not be the same");
    //   return;
    // }

    const response = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`, {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (result.status === "success") {
      dispatch(addBusName(result.data));

      setFilterBus(result.data);
      history.push("/booking");
    } else {
      dispatch(addBusName(null));
      // No single bus covers it: look for two-bus connections before giving up
      if (!directOnly)
        try {
          const conn = await (await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist/connections`, { method: "POST", body: formData })).json();
          if (conn?.status === "success" && conn.data?.length) {
            localStorage.setItem(
              "connectionResults",
              JSON.stringify({ ...conn, from: pickLocation?.name || pickLocation?.label, to: dropLocation?.name || dropLocation?.label, journeydate: dateForm(journeyStartDate) }),
            );
            history.push("/connections");
            return;
          }
        } catch (e) {}
      // Still nothing end to end: show how far buses get, and the part left to plan, on a map
      try {
        const cov = await (await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist/coverage`, { method: "POST", body: formData })).json();
        if (cov?.status === "success" && (cov.reach?.length || cov.into?.length)) {
          localStorage.setItem("tripPlan", JSON.stringify({ ...cov, journeydate: dateForm(journeyStartDate) }));
          history.push("/trip-plan");
          return;
        }
      } catch (e) {}
      toast.error(`${result?.message}`);
    }
  };

  useEffect(() => {
    if (searchInfo?.journeydate) {
      const incomingDate = new window.Date(searchInfo?.journeydate);
      setJourneyStartDate(incomingDate);
    } else if (journeyStartDate === "") {
      setJourneyStartDate(new window.Date());
    }
  }, [searchInfo]);

  return (
    <>
      <Form onSubmit={handleSubmit} style={!isHome ? { padding: 0 } : undefined}>
        {!isHome ? (
          // for home page — 2026 layout
          <div className={`m-search m-search--${mode}`} id="search">
            <div className="m-search__tabs" role="tablist" aria-label="What are you booking?">
              {[
                ["bus", "bus", "Bus"],
                ["flight", "plane", "Flights"],
                ["train", "train", "Trains"],
                ["car", "car", "Cars"],
                ["pass", "pass", "Passes"],
              ].map(([id, icon, label]) => (
                <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? "is-on" : ""} onClick={() => setMode(id)} data-haptic="selection">
                  <Icon name={icon} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {mode === "bus" && (
              <>
                <div className="m-plan" role="radiogroup" aria-label="What to book">
                  {PLANS.map((x) => (
                    <button key={x.id} type="button" role="radio" aria-checked={plan === x.id} className={`m-plan__opt${plan === x.id ? " is-on" : ""}`} onClick={() => choosePlan(x.id)}>
                      <span className="m-plan__icons" aria-hidden="true">
                        <Icon name="bus" />
                        {x.icon && (
                          <>
                            <i>+</i>
                            <Icon name={x.icon} />
                          </>
                        )}
                      </span>
                      <b>{x.label}</b>
                      <small>{x.hint}</small>
                    </button>
                  ))}
                </div>
                <div className="m-search__opts">
                  {[
                    ["one", "One-way"],
                    ["round", "Round-trip"],
                  ].map(([id, label]) => (
                    <label key={id} className="m-opt">
                      <input type="radio" name="tripType" checked={tripType === id} onChange={() => chooseTrip(id)} /> {label}
                    </label>
                  ))}
                  <span className="m-search__sep" />
                  <label className="m-opt">
                    <input type="checkbox" checked={directOnly} onChange={(e) => setDirectOnly(e.target.checked)} /> Direct only
                  </label>
                </div>
                <div className={`m-search__grid ${tripType === "one" ? "m-search__grid--oneway" : ""}`}>
                  <div className="m-field">
                    <span className="m-field__label">Leaving from</span>
                    <SearchLocation
                      classNamePrefix="rs"
                      styles={cursorStyles}
                      placeholder="City or bus stop"
                      aria-label="Leaving from"
                      options={pickLocation}
                      value={pickLocation[getPicLocation(pickLocation, values)] || null}
                      onChange={handleBoardingChange}
                      ref={locationRef}
                      components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
                    />
                  </div>
                  <div className="m-field m-field--to">
                    <button type="button" className={`m-search__swap ${spun ? "is-spun" : ""}`} onClick={handleSwap} aria-label="Swap from and to" data-haptic="selection">
                      <Icon name="swap" />
                    </button>
                    <span className="m-field__label">Going to</span>
                    <SearchLocation
                      classNamePrefix="rs"
                      styles={cursorStyles}
                      placeholder="City or bus stop"
                      aria-label="Going to"
                      options={dropLocation}
                      value={dropLocation[getDropLocation(dropLocation, values)] || null}
                      onChange={handleDroppingChange}
                      components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
                    />
                  </div>
                  <div className="m-field m-field--dr">
                    <DateRange
                      mode={tripType === "round" ? "range" : "single"}
                      start={toYmd(journeyStartDate instanceof Date ? journeyStartDate : null)}
                      end={toYmd(journeyReturnDate instanceof Date ? journeyReturnDate : null)}
                      labels={["Depart", "Return"]}
                      onChange={({ start, end }) => {
                        setJourneyStartDate(fromYmd(start));
                        if (tripType === "round") setJourneyReturnDate(end ? fromYmd(end) : "");
                      }}
                    />
                  </div>
                </div>
                <div className="m-search__actions">
                  <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                    <Icon name="search" /> Search
                  </button>
                </div>
              </>
            )}

            {mode !== "bus" && (
              <>
                <MobilitySearch ref={mobilityRef} mode={mode} locations={location} />
                <div className="m-search__actions">
                  <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                    <Icon name="search" /> {{ flight: "Search flights", train: "Find trains", car: "Find cars", pass: "See passes" }[mode]}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div>
            {/* for booking page */}
            <BookingPageInnerForm className="m-bpf">
              <BookingPageLocation className="m-bpf__loc">
                <span className="m-bpf__swap" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
                  </svg>
                </span>
                <SearchLocation
                  classNamePrefix="rs"
                  styles={cursorStyles}
                  placeholder={languageData?.search_form_from_input[webSettingData?.language]}
                  options={pickLocation}
                  value={pickLocation[getPicLocation(pickLocation, values)]}
                  onChange={handleBoardingChange}
                  components={{
                    DropdownIndicator: () => null,
                    IndicatorSeparator: () => null,
                  }}
                />
                <SearchLocation
                  classNamePrefix="rs"
                  styles={cursorStyles}
                  placeholder={languageData?.search_form_to_input[webSettingData?.language]}
                  options={dropLocation}
                  value={dropLocation[getDropLocation(dropLocation, values)]}
                  onChange={handleDroppingChange}
                  components={{
                    DropdownIndicator: () => null,
                    IndicatorSeparator: () => null,
                  }}
                />
              </BookingPageLocation>

              {/* booking page */}
              <BookingPageDate className="m-bp-dates">
                <DateRange
                  mode="range"
                  endOptional
                  endPlaceholder="Add return (optional)"
                  start={toYmd(journeyStartDate instanceof Date ? journeyStartDate : null)}
                  end={toYmd(journeyReturnDate instanceof Date ? journeyReturnDate : null)}
                  labels={["Depart", "Return"]}
                  onChange={({ start, end }) => {
                    setJourneyStartDate(fromYmd(start));
                    setJourneyReturnDate(end ? fromYmd(end) : "");
                  }}
                />
              </BookingPageDate>

              <BookingPageSearchBtn
                className="m-bpf__btn"
                searchbtnbgcolor={webSettingData?.buttoncolor}
                searchbtnbghvcolor={webSettingData?.buttoncolorhover}
                btntextcolor={webSettingData?.buttontextcolor}
                type="submit"
              >
                {languageData?.search_form_button_booking_page[webSettingData?.language]}
              </BookingPageSearchBtn>
            </BookingPageInnerForm>
          </div>
        )}
      </Form>
    </>
  );
};

export default SearchForm;
