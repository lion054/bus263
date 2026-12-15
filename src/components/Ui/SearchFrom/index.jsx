import moment from "moment";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router-dom";
// import Select from "react-select";
import { toast } from "react-toastify";
import exchangePhoto from "../../../assets/images/exchange.svg";
import Icon from "../Icon";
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

const SearchForm = ({ locationRef, searchInfo, setFilterBus }) => {
  const { webSettingData, languageData, journeyDepartureDate } = useSelector(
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

  const [spun, setSpun] = useState(false);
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
          <div className="m-search" id="search">
            <div className="m-search__grid">
              <div className="m-field">
                <span className="m-field__label">
                  <Icon name="pin" /> {languageData?.search_form_from_input?.[webSettingData?.language] || "From"}
                </span>
                <SearchLocation
                  classNamePrefix="rs"
                  styles={cursorStyles}
                  placeholder="Leaving from"
                  aria-label="Leaving from"
                  options={pickLocation}
                  value={pickLocation[getPicLocation(pickLocation, values)] || null}
                  onChange={handleBoardingChange}
                  ref={locationRef}
                  components={{
                    DropdownIndicator: () => null,
                    IndicatorSeparator: () => null,
                  }}
                />
              </div>
              <div className="m-field m-field--to">
                <button
                  type="button"
                  className={`m-search__swap ${spun ? "is-spun" : ""}`}
                  onClick={handleSwap}
                  aria-label="Swap from and to"
                  data-haptic="selection"
                >
                  <Icon name="swap" />
                </button>
                <span className="m-field__label">
                  <Icon name="flag" /> {languageData?.search_form_to_input?.[webSettingData?.language] || "To"}
                </span>
                <SearchLocation
                  classNamePrefix="rs"
                  styles={cursorStyles}
                  placeholder="Going to"
                  aria-label="Going to"
                  options={dropLocation}
                  value={dropLocation[getDropLocation(dropLocation, values)] || null}
                  onChange={handleDroppingChange}
                  components={{
                    DropdownIndicator: () => null,
                    IndicatorSeparator: () => null,
                  }}
                />
              </div>
              <div className="m-field">
                <span className="m-field__label">
                  <Icon name="calendar" /> {languageData?.search_form_start_date?.[webSettingData?.language] || "Depart"}
                </span>
                <Calendar
                  onChange={startJourneyDateHandler}
                  value={journeyStartDate}
                  clearIcon={null}
                  dateFormat="MM/dd/yyyy"
                  minDate={moment().toDate()}
                />
              </div>
              <div className="m-field">
                <span className="m-field__label">
                  <Icon name="calendar" /> {languageData?.search_form_retrurn_date?.[webSettingData?.language] || "Return"}
                </span>
                <Calendar
                  onChange={returnJourneyDateHandler}
                  value={journeyReturnDate}
                  clearIcon={null}
                  dateFormat="MM/dd/yyyy"
                  minDate={journeyStartDate || moment().toDate()}
                  dayPlaceholder="dd"
                  monthPlaceholder="mm"
                  yearPlaceholder="yyyy"
                />
              </div>
              <button type="submit" className="m-btn m-search__submit" data-haptic="medium">
                <Icon name="search" />
                {languageData?.search_form_button?.[webSettingData?.language] || "Search buses"}
              </button>
            </div>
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
                    dateFormat="MM/dd/yyyy"
                    minDate={moment().toDate()}
                  />
                </BookingPageJourneyDate>
                <BookingPageReturnDate>
                  <DateText>Return (Optional)</DateText>
                  <Calendar
                    onChange={returnJourneyDateHandler}
                    value={journeyReturnDate}
                    clearIcon={null}
                    dateFormat="MM/dd/yyyy"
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
