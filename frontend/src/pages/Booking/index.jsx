/* eslint-disable react-hooks/exhaustive-deps */
import { BusFilters, SortBar, applyFiltersAndSort, EMPTY_FILTERS } from "../../components/Ui/BusFilters";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useHistory } from "react-router";
import { Link } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Spinner from "../../bootstrap/Spinner/index";
import BusName from "../../components/Ui/BusNames/BusName";
import MobileBusName from "../../components/Ui/BusNames/MobileBusName/index.jsx";
import SearchFrom from "../../components/Ui/SearchFrom";
import {
  getMaxValue,
  getMinValue,
  isRegurnDateValid,
  toUpperFirst,
} from "../../helpers";
// import languageData from "../../lib/lang.config.json";
import {
  BookingBody,
  CardHeaderList,
  CardHeaderListUl,
  Date,
  Depature,
  HeroComponent,
  HeroWrapper,
  InnerContainer,
  Location,
  LocationAndDate,
  NotFound,
  PageLoaderContainer,
  RightSide,
  SearchFormWrapper,
  TripHeader,
  TripHeaderLeft,
  TripHeaderRight,
} from "./Booking.styles.js";
import moment from "moment";
import { trackEvent } from "../../lib/analytics";

const Booking = () => {
  const { webSettingData, busLists, error, searchInfoStore, languageData } =
    useSelector((state) => state.busLists);

  const [pageLoader, setPageLoader] = useState(true);
  const [isLoadingTrip, setIsLoadingTrip] = useState(true);

  const [userProfileInfo, setUserProfileInfo] = useState(null);
  const [busTypes, setBusTypes] = useState("");
  const [selectedFleet, setSelectedFleet] = useState("");

  const [isLoading, setLoading] = useState(true);
  const [heroData, setHeroData] = useState([]);
  const [width, setWidth] = useState();
  const [rangeValue, setRangeValue] = useState({
    min: 0,
    max: 100000,
  });
  const [commomArray, setCommomArray] = useState([]);
  const [arrivalDuration, setArrivalDuration] = useState("");
  const [departureDuration, setDepartureDuration] = useState();
  const [location, setLocation] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [bookingInfo, setBookingInfo] = useState();
  const [journeyInfo, setJourneyInfo] = useState();

  const [searchInfo, setSearchInfo] = useState({
    pick_location: "",
    drop_location: "",
    journeydate: "",
  });
  const [busTypesArray, setBusTypesArray] = useState([]);

  const [departureArray, setDepartureArray] = useState([]);
  const [arrivalArray, setArrivalArray] = useState([]);
  const [selectedCommonArray, setSelectedCommonArray] = useState([]);
  const [priceRange, setPriceRange] = useState(null);
  const [filterPriceRange, setFilterPriceRange] = useState(null);
  const history = useHistory();
  const newFilterBus = busLists?.filter(
    (item, index) =>
      item?.adult_fair >= rangeValue.min && item?.adult_fair <= rangeValue.max
  );
  const [roundCheck, setRoundCheck] = useState(false);
  const [firstJourneyDateCheck, setFirstJourneyDateCheck] = useState(false);

  const [filterBus, setFilterBus] = useState(newFilterBus);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sortBy, setSortBy] = useState("best");
  const [showFilters, setShowFilters] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  // Two-bus connection booked as one: show only the bus for the current leg.
  const conn = useMemo(() => { try { return JSON.parse(localStorage.getItem("connectionBooking") || "null"); } catch (e) { return null; } }, [filterBus]); // eslint-disable-line react-hooks/exhaustive-deps
  const connLeg = conn && conn.step < 2 ? conn.legs?.[conn.step] : null;
  const legBuses = useMemo(() => (connLeg ? (filterBus || []).filter((b) => Number(b.tripid ?? b.trip_id) === Number(connLeg.trip_id)) : filterBus), [filterBus, connLeg]);
  const visibleBuses = useMemo(() => applyFiltersAndSort(legBuses, filters, sortBy), [legBuses, filters, sortBy]);
  const currency = webSettingData?.currency_symbol || "$";
  useEffect(() => { setFilters(EMPTY_FILTERS); }, [searchInfo]);
  useEffect(() => {
    setBookingInfo(JSON.parse(localStorage.getItem("bookingInfo")));
  }, [roundCheck]);
  useEffect(() => {
    setJourneyInfo(JSON.parse(localStorage.getItem("journeyInfo")));
  }, [firstJourneyDateCheck]);

  const handleDepartureChange = (e) => {
    const value = e.target.id;

    if (e.target.checked === true) {
      setDepartureDuration(value);
    } else {
      setDepartureDuration("");
    }
  };

  const handleArrivalChange = (e) => {
    const value = e.target.id;
    if (e.target.checked === true) {
      setArrivalDuration(value);
    } else {
      setArrivalDuration("");
    }
  };

  const handleBusTypeChange = (e) => {
    const value = e.target.id;

    if (e.target.checked === true) {
      setBusTypes(value);
    }

    // update fleet
    const updatedFleet = fleet?.map((item) => {
      if (item.id === value) {
        return {
          ...item,
          busType: {
            ...item.busType,
            isSelected: !item.busType.isSelected,
          },
        };
      } else {
        return {
          ...item,
          busType: {
            ...item.busType,
            isSelected: false,
          },
        };
      }
    });

    if (updatedFleet.length > 0) setFleet(updatedFleet);

    // set selected fleet
    const getSelectedFleet = updatedFleet?.find(
      (item) => item.busType.isSelected
    );
    setSelectedFleet(getSelectedFleet || "");
  };

  useEffect(() => {
    if (width > 768) {
      setFilterBus(newFilterBus);
    }

    setTimeout(() => {
      setPageLoader(false);
    }, 1000);
  }, []);

  useEffect(() => {
    setCommomArray([...busTypesArray, ...departureArray, ...arrivalArray]);
  }, [busTypesArray, departureArray, arrivalArray]);
  useEffect(() => {
    function getUnique(array) {
      var uniqueArray = [];

      // Loop through array values
      for (let i = 0; i < array.length; i++) {
        if (uniqueArray.indexOf(array[i]) === -1) {
          uniqueArray.push(array[i]);
        }
      }
      return uniqueArray;
    }

    setSelectedCommonArray(getUnique(commomArray));
  }, [commomArray]);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/frontend/fleets`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success") {
          const fleetData = data?.data?.map((item) => ({
            ...item,
            busType: {
              isSelected: false,
            },
          }));

          setFleet(fleetData);
        } else {
          setFleet([]);
        }
      });
    setUserProfileInfo(JSON.parse(localStorage.getItem("userProfileInfo")));
  }, []);

  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  useEffect(() => {
    if (busLists === undefined || busLists?.length > 0) {
      setLoading(false);
    }

    setSearchInfo(JSON.parse(localStorage.getItem("searchInfo")));

    if (
      getMaxValue(busLists) !== undefined &&
      getMinValue(busLists) !== undefined
    ) {
      setRangeValue((Prevstate) => ({
        min: Prevstate?.min,
        max: Prevstate?.max,
      }));
    }
  }, [busLists]);

  useEffect(() => {
    function priceFilter(array, rangeValue) {
      var uniqueArray = [];

      // Loop through array values
      for (let i = 0; i < array?.length; i++) {
        if (
          rangeValue?.min <= array[i]?.adult_fair &&
          rangeValue?.max >= array[i]?.adult_fair
        ) {
          uniqueArray.push(array[i]);
        } else {
          uniqueArray.push([]);
        }
      }
      return uniqueArray;
    }

    setPriceRange(priceFilter(busLists, rangeValue));
  }, []);

  useEffect(() => {
    function selectedPriceFilter(array, rangeValue) {
      var uniqueArray = [];
      // Loop through array values
      for (let i = 0; i < array?.length; i++) {
        if (
          rangeValue?.min <= array[i]?.adult_fair &&
          rangeValue?.max >= array[i]?.adult_fair
        ) {
          uniqueArray.push(array[i]);
        }
      }

      return uniqueArray;
    }

    if (width > 768) {
      setFilterPriceRange(selectedPriceFilter(newFilterBus, rangeValue));
      setFilterBus(selectedPriceFilter(newFilterBus, rangeValue));
    }
  }, [rangeValue, selectedCommonArray]);

  async function getFilteredBusLists() {
    if (searchInfo?.pickLocation && searchInfo?.dropLocation) {
      try {
        setIsLoadingTrip(true);
        trackEvent("search", { search_term: `${getLocationName(searchInfo.pickLocation) || searchInfo.pickLocation} to ${getLocationName(searchInfo.dropLocation) || searchInfo.dropLocation}`, travel_date: searchInfo.journeydate });

        const response = await fetch(
          `${process.env.REACT_APP_API_MODULE_DOMAIN}/triplist`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              // a connection's bus 2 is its own search: bus 1's details would trigger the same-day return rule
              first_journeydate: connLeg ? null : filterBus?.[0]?.journey_date || searchInfo?.journeydate || null,
              trip_id: connLeg ? null : bookingInfo?.trip_id || null,
              subtripId: connLeg ? null : bookingInfo?.subtripId || null,
              fleet_id: selectedFleet?.id,
              ariv_time: arrivalDuration,
              dep_time: departureDuration,
              journeydate: searchInfo?.journeydate,
              drop_location_id: searchInfo?.dropLocation,
              pick_location_id: searchInfo?.pickLocation,
            }),
          }
        );
        const result = await response.json();
        setIsLoadingTrip(false);
        if (result?.status === "success") {
          setFilterBus(result?.data);
        } else {
          setFilterBus([]);
        }
      } catch (err) {
        setIsLoadingTrip(false);
        setFilterBus([]);
      }
    }

    // setFilterBus(newBusLists);
  }

  useEffect(() => {
    // if (selectedFleet || departureDuration || arrivalDuration) {
    getFilteredBusLists();
  }, [selectedFleet, departureDuration, arrivalDuration, searchInfo]);

  useEffect(() => {
    setWidth(window.innerWidth);
  }, []);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_DOMAIN}/hero`)
      .then((res) => res.json())
      .then((data) => {
        setHeroData(data.data[0]);
      });

    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`)
      .then((res) => res.json())
      .then((data) => {
        setLocation(data.data);
      });
  }, []);

  const handleCheckout = () => {
    history.push("/checkout");
  };

  const prettyTripDate = (d) => {
    const x = d ? new window.Date(`${String(d).slice(0, 10)}T12:00`) : null;
    return x && !isNaN(x) ? x.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
  };
  const getLocationName = (id) => {
    const locationName = location.find((item) => item.id === id);
    return String(locationName?.name || "").split(",")[0];
  };

  const locationProvider = (type) => {
    const from = getLocationName(searchInfoStore?.pickLocation || searchInfo?.pickLocation);
    const to = getLocationName(searchInfoStore?.dropLocation || searchInfo?.dropLocation);

    if (from && to) {
      return type === "forward" ? `${from} → ${to}` : `${to} → ${from}`;
    } else {
      return "Loading...";
    }
  };

  return (
    <div>
      {pageLoader && (
        <PageLoaderContainer>
          <Spinner></Spinner>
        </PageLoaderContainer>
      )}

      {!pageLoader && (
        <Layout title="Booking" userProfileInfo={userProfileInfo}>
          {/* start hero section */}
          {width <= 768 && !connLeg && (
            <div className="m-tripbar">
              <a className="m-tripbar__back" href="/" aria-label="Back to home">‹</a>
              <button type="button" className="m-tripbar__main" onClick={() => setEditOpen(true)}>
                <b>{locationProvider("forward")}</b>
                <span>{prettyTripDate(searchInfoStore?.journeydate || searchInfo?.journeydate)}{(searchInfoStore?.returnDate || searchInfo?.returnDate) && !String(searchInfoStore?.returnDate || searchInfo?.returnDate).includes("NaN") ? " · return" : ""}</span>
              </button>
              <button type="button" className="m-tripbar__edit" onClick={() => setEditOpen(true)}>Edit</button>
            </div>
          )}
          {width <= 768 && editOpen && (
            <div className="m-flt-sheet m-edit-sheet" role="dialog" aria-modal="true" aria-label="Change search" onClick={(e) => e.target === e.currentTarget && setEditOpen(false)}>
              <div className="m-edit-sheet__panel">
                <div className="m-edit-sheet__head">
                  <b>Change your search</b>
                  <button type="button" onClick={() => setEditOpen(false)} aria-label="Close">✕</button>
                </div>
                <SearchFrom searchInfo={searchInfo} setFilterBus={(v) => { setFilterBus(v); setEditOpen(false); }} />
              </div>
            </div>
          )}
          {connLeg && (
            <div className="m-connbar">
              <span className="m-connbar__step">Bus {conn.step + 1} of 2</span>
              <div>
                <b>{String(connLeg.from || "").split(",")[0]} → {String(connLeg.to || "").split(",")[0]} · {connLeg.departs}</b>
                <small>{conn.step === 0 ? `Then bus 2 to ${String(conn.legs[1].to || "").split(",")[0]}. You pay for both at checkout.` : "Choose seats on your connecting bus, then pay once for both."}</small>
              </div>
              <button type="button" onClick={() => { localStorage.removeItem("connectionBooking"); localStorage.removeItem("journeyInfo"); window.location.assign("/connections"); }}>Cancel</button>
            </div>
          )}
          <HeroWrapper className={`m-bp-herowrap${connLeg ? " is-conn" : ""}`}>
            <HeroComponent className="m-bp-hero" img={heroData?.image} />
            {filterBus?.length === 0 ? (
              <></>
            ) : (
              <>
                <SearchFormWrapper>
                  <SearchFrom
                    searchInfo={searchInfo}
                    setFilterBus={setFilterBus}
                  />
                </SearchFormWrapper>
              </>
            )}
          </HeroWrapper>
          {/* end hero section */}

          {/* start card section */}
          {/* {busLists?.length <= 0 ? (
            <div>
              <Spinner></Spinner>
            </div>
          ) : (
          )} */}

          <Container>
            <InnerContainer>
              {error ? (
                <>
                  <h4 style={{ textAlign: "center" }}>{error.message}</h4>
                  <p>
                    {languageData?.search_again_message
                      ? languageData?.search_again_message[
                          webSettingData?.language
                        ]
                      : "search_again_message"}

                    <Link to="/checkout">
                      {languageData?.checkout
                        ? languageData?.checkout[webSettingData?.language]
                        : "checkout"}
                    </Link>
                  </p>
                </>
              ) : (
                <>
                  {width <= 768 ? (
                    // <div>
                    //   {filterBus?.length &&
                    //     filterBus?.map((item, index) => (
                    //       <MobileBusName
                    //         setFirstJourneyDateCheck={setFirstJourneyDateCheck}
                    //         setRoundCheck={setRoundCheck}
                    //         tripData={item}
                    //         key={item.id}
                    //         fleet={fleet}
                    //       />
                    //     ))}
                    // </div>

                    <div>
                      {isLoadingTrip ? (
                        <Spinner />
                      ) : (
                        <>
                          {filterBus?.length > 0 && (
                            <div className="m-res-head m-res-head--mobile">
                              <div className="m-res-head__row">
                                <strong>{visibleBuses.length} of {legBuses.length} buses</strong>
                                <button type="button" className="m-flt-toggle" onClick={() => setShowFilters(true)}>
                                  Filters{filters.companies.length + filters.windows.length + (filters.direct ? 1 : 0) + (filters.maxPrice != null ? 1 : 0) + (filters.maxHours != null ? 1 : 0) > 0 ? " •" : ""}
                                </button>
                              </div>
                              <SortBar buses={filterBus} sortBy={sortBy} setSortBy={setSortBy} currency={currency} />
                            </div>
                          )}
                          {showFilters && (
                            <div className="m-flt-sheet" role="dialog" aria-modal="true" aria-label="Filters" onClick={(e) => e.target === e.currentTarget && setShowFilters(false)}>
                              <BusFilters buses={filterBus} filters={filters} setFilters={setFilters} resultCount={visibleBuses.length} currency={currency} onClose={() => setShowFilters(false)} />
                            </div>
                          )}
                          {filterBus?.length > 0 && visibleBuses.length === 0 && (
                            <div className="m-res-empty">
                              <b>No buses match your filters</b>
                              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</button>
                            </div>
                          )}
                          {visibleBuses.map((item, index) => (
                            <MobileBusName
                              setFirstJourneyDateCheck={
                                setFirstJourneyDateCheck
                              }
                              setRoundCheck={setRoundCheck}
                              tripData={item}
                              key={item.id}
                              fleet={fleet}
                            />
                          ))}
                        </>
                      )}
                      {filterBus?.length === 0 && (
                        <>
                          <NotFound>
                            {languageData?.result_not_found
                              ? languageData?.result_not_found[
                                  webSettingData?.language
                                ]
                              : "result_not_found"}
                          </NotFound>
                          <a
                            href="/"
                            style={{
                              color: "#d11111",
                              textDecoration: "none",
                            }}
                          >
                            {languageData?.back_to_home
                              ? languageData?.back_to_home[
                                  webSettingData?.language
                                ]
                              : "back_to_home"}
                          </a>
                        </>
                      )}
                    </div>
                  ) : (
                    <>
                      <>
                        <TripHeader>
                          <TripHeaderLeft>
                            <Depature>
                              {
                                languageData?.booking_page_departure_title[
                                  webSettingData?.language
                                ]
                              }
                            </Depature>
                            <LocationAndDate>
                              <Location>{locationProvider("forward")}</Location>
                              <Date>{prettyTripDate(searchInfoStore?.journeydate || searchInfo?.journeydate)}</Date>
                            </LocationAndDate>
                          </TripHeaderLeft>

                          {!isRegurnDateValid(searchInfoStore?.returnDate) && (
                            <TripHeaderRight>
                              <Depature>
                                {
                                  languageData?.booking_page_return_title[
                                    webSettingData?.language
                                  ]
                                }
                              </Depature>
                              <LocationAndDate>
                                <Location>
                                  {locationProvider("reverse")}
                                </Location>
                                <Date>{prettyTripDate(searchInfoStore?.returnDate)}</Date>
                              </LocationAndDate>
                            </TripHeaderRight>
                          )}
                        </TripHeader>

                        <BookingBody>
                          {filterBus?.length > 0 ? <BusFilters
                            buses={filterBus}
                            filters={filters}
                            setFilters={setFilters}
                            resultCount={visibleBuses.length}
                            currency={currency}
                          /> : <div />}

                          <RightSide>
                            <div className="m-res-head">
                              <strong>
                                {visibleBuses.length} of {legBuses?.length || 0} buses
                              </strong>
                              <SortBar buses={filterBus} sortBy={sortBy} setSortBy={setSortBy} currency={currency} />
                            </div>

                            {arrivalDuration &&
                            departureDuration &&
                            busTypes?.length > 0 ? (
                              <>
                                {/* {selectedCommonArray?.length >= 0 ? (
                                  <NotFound>
                                    {languageData?.result_not_found
                                      ? languageData?.result_not_found[
                                          webSettingData?.language
                                        ]
                                      : "result_not_found"}
                                  </NotFound>
                                ) : (
                                  <>
                                    {filterPriceRange?.map((item, index) => (
                                      <BusName
                                        tripData={item}
                                        key={index}
                                        fleet={fleet}
                                      />
                                    ))}
                                  </>
                                )} */}
                              </>
                            ) : (
                              <>
                                {isLoadingTrip ? (
                                  <Spinner />
                                ) : (
                                  <>
                                    {filterBus?.length > 0 && visibleBuses.length === 0 && (
                                      <div className="m-res-empty">
                                        <b>No buses match your filters</b>
                                        <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</button>
                                      </div>
                                    )}
                                    {visibleBuses.map((item, index) => (
                                      <BusName
                                        setFirstJourneyDateCheck={
                                          setFirstJourneyDateCheck
                                        }
                                        setRoundCheck={setRoundCheck}
                                        tripData={item}
                                        key={item.id}
                                        fleet={fleet}
                                      />
                                    ))}
                                  </>
                                )}

                                {filterBus?.length === 0 && (
                                  <>
                                    <NotFound>
                                      {languageData?.result_not_found
                                        ? languageData?.result_not_found[
                                            webSettingData?.language
                                          ]
                                        : "result_not_found"}
                                    </NotFound>
                                    <a
                                      href="/"
                                      style={{
                                        color: "#d11111",
                                        textDecoration: "none",
                                      }}
                                    >
                                      {languageData?.back_to_home
                                        ? languageData?.back_to_home[
                                            webSettingData?.language
                                          ]
                                        : "back_to_home"}
                                    </a>
                                  </>
                                )}
                              </>
                            )}

                            {/* arrivalDuration,       
         departureDuration,             
         busTypes, */}

                            {/* {filterBus?.map((item) => (
           <BusName tripData={item} key={item.id} />
         ))} */}
                          </RightSide>
                        </BookingBody>
                      </>
                      {isLoading ? (
                        <Spinner />
                      ) : filterBus?.length > 0 ? (
                        <></>
                      ) : (
                        <>
                          {/* <div
                            style={{
                              margin: "auto",
                              width: "100%",
                              padding: "50px",
                            }}
                          >
                            <Spinner />
                          </div> */}

                          {/* <ErrorMsg>
                              Sorry no bus found with your search. Please search  again
                            </ErrorMsg> */}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </InnerContainer>
          </Container>

          {/* end card section */}
        </Layout>
      )}
    </div>
  );
};

export default Booking;
