import moment from "moment";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router-dom";
// import Select from "react-select";
import { toast } from "react-toastify";
import exchangePhoto from "../../../assets/images/exchange.svg";
import Icon from "../Icon";
import { addDays, openCars, openStays, toWhatsApp } from "../../../lib/stays";
import { dateForm, getDropLocation, getPicLocation } from "../../../helpers.js";
import {
  addBusName,
  regularBookingInformation,
  SearchInfoStore,
  updateFareSummery,
  setJourneyDepartureDate,
} from "../../../redux/action/busAction.js";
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

const SearchForm = ({ locationRef, searchInfo, setFilterBus }) => {
  const { webSettingData, languageData, journeyDepartureDate, contactInfoData } = useSelector(
    (state) => state.busLists
  );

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

    const response = await fetch(
      `${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`,
      {
        method: "POST",
        body: formData,
      }
    );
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

  const locationData = async () => {
    const response = await fetch(
      `${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`
    );
    const result = await response.json();
    setLocation(result.data);

    let locations = [];

    result?.data?.map((item) =>
      locations.push({
        value: item?.name,
        label: item?.name,
        id: item?.id,
      })
    );

    // console.log("locations :---> ", locations);
    setPickLocation(locations);
    setDropLocation(locations);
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
        updateLoc.push({
          value: location[i]?.name,
          label: location[i]?.name,
          id: location[i]?.id,
        });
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
        updateLoc.push({
          value: location[i]?.name,
          label: location[i]?.name,
          id: location[i]?.id,
        });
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
  // search card modes: bus tickets, stays (hotels / BnBs), or bus + stay
  const [mode, setMode] = useState("bus"); // bus | car | pass  (stays: via the "Bus + Stay" button)
  const withStay = useRef(false); // "Bus + Stay" button
  const [carIn, setCarIn] = useState(() => new window.Date());
  const [carOut, setCarOut] = useState(() => addDays(new window.Date(), 3));
  const [passType, setPassType] = useState("Monthly · all city routes");
  const [passLine, setPassLine] = useState("");
  const [passStart, setPassStart] = useState(() => new window.Date());
  const searchCars = () => {
    const dest = stayPlace();
    if (!dest) return toast.error("Choose a pick-up city");
    if (carOut <= carIn) return toast.error("Drop-off must be after pick-up");
    openCars({ name: dest.name, from: carIn, to: carOut });
  };
  const requestPass = () => {
    const dest = stayPlace();
    if (!dest) return toast.error("Choose your city");
    const wa = toWhatsApp(contactInfoData?.contact);
    const msg = `Hi, I'd like a bus pass.\nCity: ${dest.name}\nPass: ${passType}\nLine/route: ${passLine || "any"}\nStart: ${moment(passStart).format("D MMM YYYY")}`;
    if (!wa) return toast.error("Pass requests aren't open yet. Please contact us.");
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };
  const [tripType, setTripType] = useState("one");
  const [directOnly, setDirectOnly] = useState(false);
  const [guests, setGuests] = useState(2);
  const chooseTrip = (t) => {
    setTripType(t);
    if (t === "one") setJourneyReturnDate("");
  };
  const stayPlace = () => (Array.isArray(location) ? location : []).find((l) => l.id === values.drop_location);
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
    if (mode === "car") return searchCars();
    if (mode === "pass") return requestPass();
    const alsoStay = withStay.current;
    withStay.current = false;
    // Remove all old local storage data
    dispatch(regularBookingInformation(" "));
    dispatch(updateFareSummery(null));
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
    localStorage.removeItem("passengerInformation");

    // localStorage.clear();

    const formData = new FormData();
    const pickLocation = location.find(
      (item) => item.id === values.pick_location
    );
    const dropLocation = location.find(
      (item) => item.id === values.drop_location
    );

    if (!pickLocation?.id && !dropLocation?.id) {
      toast.error(
        "Please select your pick up point and Please select your destination"
      );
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

    if (alsoStay) {
      const checkin = journeyStartDate;
      const checkout = journeyReturnDate && journeyReturnDate > checkin ? journeyReturnDate : addDays(checkin, 2);
      openStays({ name: dropLocation?.name, checkin, checkout, adults: guests }, "hotels");
    }

    // if (searchInfo?.journeydate === searchInfo?.returnDate) {
    //   toast.error("journey date and return date must not be the same");
    //   return;
    // }

    const response = await fetch(
      `${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`,
      {
        method: "POST",
        body: formData,
      }
    );

    const result = await response.json();

    if (result.status === "success") {
      dispatch(addBusName(result.data));

      setFilterBus(result.data);
      history.push("/booking");
    } else {
      dispatch(addBusName(null));
      // No single bus covers it: look for two-bus connections before giving up
      if (!directOnly) try {
        const conn = await (
          await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist/connections`, { method: "POST", body: formData })
        ).json();
        if (conn?.status === "success" && conn.data?.length) {
          localStorage.setItem(
            "connectionResults",
            JSON.stringify({ ...conn, from: pickLocation?.name || pickLocation?.label, to: dropLocation?.name || dropLocation?.label, journeydate: dateForm(journeyStartDate) })
          );
          history.push("/connections");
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
                  <div className="m-field m-field--dates">
                    <div>
                      <span className="m-field__label">Depart</span>
                      <Calendar onChange={startJourneyDateHandler} value={journeyStartDate} clearIcon={null} format="dd/MM/y" calendarIcon={null} minDate={moment().toDate()} />
                    </div>
                    {tripType === "round" && (
                      <div>
                        <span className="m-field__label">Return</span>
                        <Calendar
                          onChange={returnJourneyDateHandler}
                          value={journeyReturnDate}
                          clearIcon={null}
                          format="dd/MM/y"
                          calendarIcon={null}
                          minDate={journeyStartDate || moment().toDate()}
                          dayPlaceholder="dd"
                          monthPlaceholder="mm"
                          yearPlaceholder="yyyy"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div className="m-search__actions">
                  <button type="submit" className="m-btn m-btn--ghost m-search__alt" onClick={() => (withStay.current = true)} data-haptic="medium">
                    Bus + Stay
                  </button>
                  <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                    <Icon name="search" /> Search
                  </button>
                </div>
              </>
            )}

            {mode === "car" && (
              <>
                <div className="m-search__opts">
                  <span className="m-search__hint">Car hire at your destination, compared across rental companies</span>
                </div>
                <div className="m-search__grid m-search__grid--car">
                  <div className="m-field">
                    <span className="m-field__label">Pick-up city</span>
                    <SearchLocation
                      classNamePrefix="rs"
                      styles={cursorStyles}
                      placeholder="City or town"
                      aria-label="Pick-up city"
                      options={dropLocation}
                      value={dropLocation[getDropLocation(dropLocation, values)] || null}
                      onChange={handleDroppingChange}
                      components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
                    />
                  </div>
                  <div className="m-field m-field--dates">
                    <div>
                      <span className="m-field__label">Pick-up</span>
                      <Calendar
                        onChange={(d) => {
                          setCarIn(d);
                          if (carOut <= d) setCarOut(addDays(d, 1));
                        }}
                        value={carIn}
                        clearIcon={null}
                        format="dd/MM/y"
                        calendarIcon={null}
                        minDate={moment().toDate()}
                      />
                    </div>
                    <div>
                      <span className="m-field__label">Drop-off</span>
                      <Calendar onChange={setCarOut} value={carOut} clearIcon={null} format="dd/MM/y" calendarIcon={null} minDate={addDays(carIn, 1)} />
                    </div>
                  </div>
                </div>
                <div className="m-search__actions">
                  <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                    <Icon name="search" /> Search cars
                  </button>
                </div>
              </>
            )}

            {mode === "pass" && (
              <>
                <div className="m-search__opts">
                  {["Monthly · all city routes", "Monthly · one line", "Weekly · all city routes"].map((t) => (
                    <label key={t} className="m-opt">
                      <input type="radio" name="passType" checked={passType === t} onChange={() => setPassType(t)} /> {t}
                    </label>
                  ))}
                </div>
                <div className="m-search__grid m-search__grid--pass">
                  <div className="m-field">
                    <span className="m-field__label">City</span>
                    <SearchLocation
                      classNamePrefix="rs"
                      styles={cursorStyles}
                      placeholder="Your city"
                      aria-label="City"
                      options={dropLocation}
                      value={dropLocation[getDropLocation(dropLocation, values)] || null}
                      onChange={handleDroppingChange}
                      components={{ DropdownIndicator: () => null, IndicatorSeparator: () => null }}
                    />
                  </div>
                  <div className="m-field">
                    <span className="m-field__label">Line or route {passType.includes("one line") ? "" : "(optional)"}</span>
                    <input className="m-input" value={passLine} onChange={(e) => setPassLine(e.target.value)} placeholder="e.g. Town – Chitungwiza" />
                  </div>
                  <div className="m-field">
                    <span className="m-field__label">Starts</span>
                    <Calendar onChange={setPassStart} value={passStart} clearIcon={null} format="dd/MM/y" calendarIcon={null} minDate={moment().toDate()} />
                  </div>
                </div>
                <div className="m-search__actions">
                  <span className="m-search__hint">We confirm price and pick-up details with you on WhatsApp</span>
                  <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                    <Icon name="pass" /> Request pass
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div>
            {/* for booking page */}
            <BookingPageExchangePhoto src={exchangePhoto} alt="exchangePhoto" />
            <BookingPageInnerForm>
              <BookingPageLocation>
                <SearchLocation
                  classNamePrefix="rs"
                  styles={cursorStyles}
                  placeholder={
                    languageData?.search_form_from_input[
                      webSettingData?.language
                    ]
                  }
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
                  placeholder={
                    languageData?.search_form_to_input[webSettingData?.language]
                  }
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
              <BookingPageDate>
                <BookingPageJourneyDate>
                  <DateText>Depart</DateText>
                  <Calendar
                    onChange={startJourneyDateHandler}
                    value={journeyStartDate}
                    clearIcon={null}
                    format="dd/MM/y"
                    calendarIcon={<Icon name="calendar" className="m-cal-ico" />}
                    minDate={moment().toDate()}
                    dayPlaceholder="dd"
                    monthPlaceholder="mm"
                    yearPlaceholder="yyyy"
                  />
                </BookingPageJourneyDate>
                <BookingPageReturnDate>
                  <DateText>Return (Optional)</DateText>
                  <Calendar
                    onChange={returnJourneyDateHandler}
                    value={journeyReturnDate}
                    clearIcon={null}
                    format="dd/MM/y"
                    calendarIcon={<Icon name="calendar" className="m-cal-ico" />}
                    minDate={journeyStartDate}
                    valueDefault={null}
                    dayPlaceholder="dd"
                    monthPlaceholder="mm"
                    yearPlaceholder="yyyy"
                  />
                </BookingPageReturnDate>
              </BookingPageDate>

              <BookingPageSearchBtn
                searchbtnbgcolor={webSettingData?.buttoncolor}
                searchbtnbghvcolor={webSettingData?.buttoncolorhover}
                btntextcolor={webSettingData?.buttontextcolor}
                type="submit"
              >
                {
                  languageData?.search_form_button_booking_page[
                    webSettingData?.language
                  ]
                }
              </BookingPageSearchBtn>
            </BookingPageInnerForm>
          </div>
        )}
      </Form>
    </>
  );
};

export default SearchForm;
