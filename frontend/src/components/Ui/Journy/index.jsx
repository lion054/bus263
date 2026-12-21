import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router";
import { toast } from "react-toastify";
import Container from "../../../bootstrap/Container";
import { dateForm } from "../../../helpers";
import {
  addBusName,
  SearchInfoStore,
} from "../../../redux/action/busAction.js";
import Icon from "../Icon";
import { photoFor } from "../../../lib/places";

// API returns ".../public/" when a route has no photo
const hasImage = (url) => !!url && !/\/public\/?$/.test(url);
const routeImage = (item) => (hasImage(item.imglocation) ? item.imglocation : photoFor(item.name));

const Journy = () => {
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );
  const [journyHeader, setJournyHeader] = useState([]);
  const [journyData, setJournyData] = useState([]);
  const [locationName, setLocationName] = useState([]);
  const [loading, setLoading] = useState(true);
  // const [languageData, setLanguageData] = useState();

  const [journyStartDate, setJournyStartDate] = useState(new window.Date());
  const history = useHistory();
  const dispatch = useDispatch();

  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const getJourneyHeader = async () => {
    try {
      const response = await fetch(
        `${process.env.REACT_APP_API_DOMAIN}/journey`
      );
      const result = await response.json();

      if (result.status === "success") {
        setJournyHeader(result.data[0]);
        setLoading(false);
      }
    } catch (error) {
      console.error("Journey error", error);
    }
  };

  const getJourneyContent = async () => {
    try {
      const response = await fetch(
        `${process.env.REACT_APP_API_DOMAIN}/journey/trips`
      );
      const result = await response.json();

      if (result.status === "success") {
        const list = [...(result.data || [])];
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
        setJournyData(list);
        setLoading(false);
      }
    } catch (error) {
      console.error("Trips error", error);
    } finally {
      setLoading(false);
    }
  };

  const getLocation = async () => {
    try {
      const response = await fetch(
        `${process.env.REACT_APP_API_MODULE_DOMAIN}/locations`
      );
      const result = await response.json();

      if (result.status === "success") {
        setLocationName(result?.data);
        setLoading(false);
      }
    } catch (error) {
      console.error("Location error", error);
    }
  };

  useEffect(() => {
    getJourneyHeader();
    getJourneyContent();
    getLocation();

    return () => {
      setJournyHeader({});
      setJournyData({});
      setLocationName({});
    };
  }, []);

  const showLatestTrip = (pickId, dropId) => {
    const pickLocaiton = locationName.find((item) => item.id === pickId);
    const dropLocaiton = locationName.find((item) => item.id === dropId);
    const short = (n) => (n || "").split(",")[0];
    return `${short(pickLocaiton?.name)} → ${short(dropLocaiton?.name)}`;
  };

  const cityName = (id) => (locationName.find?.((l) => l.id === id)?.name || "").split(",")[0];
  const stopsLabel = (item) => {
    const n = Math.max(0, (item.stoppage || "").split(",").filter(Boolean).length - 2);
    return n ? `${n} stop${n > 1 ? "s" : ""}` : "Direct";
  };

  const [busyId, setBusyId] = useState(null);
  const rail = useRef(null);
  const paused = useRef(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      const el = rail.current;
      if (!el || paused.current || document.hidden) return;
      const card = el.firstElementChild;
      const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth * 0.8;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) el.scrollTo({ left: 0, behavior: "smooth" });
      else el.scrollBy({ left: step, behavior: "smooth" });
    }, 4500);
    return () => clearInterval(t);
  }, []);
  const scrollRail = (dir) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const handleBooking = async (item) => {
    if (busyId) return;
    setBusyId(item.id);

    const formData = new FormData();
    formData.append("pick_location_id", item?.pick_location_id);
    formData.append("drop_location_id", item?.drop_location_id);
    formData.append("journeydate", dateForm(journyStartDate));

    const searchInfo = {
      pickLocation: item?.pick_location_id,
      dropLocation: item?.drop_location_id,
      journeydate: dateForm(journyStartDate),
      returnDate: "",
    };

    dispatch(SearchInfoStore(searchInfo));
    localStorage.setItem("searchInfo", JSON.stringify(searchInfo));

    try {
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
        history.push("/booking");
      } else {
        toast.error(result?.message || "No buses found for today on this route");
      }
    } catch (e) {
      toast.error("Could not load buses. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const lang = webSettingData?.language;
  // "$25" for one-character symbols, "USD 25" otherwise
  const money = (v) => {
    const sym = webSettingData?.currency_symbol || "";
    return sym.length === 1 ? `${sym}${v}` : `${webSettingData?.currency_code || sym} ${v}`;
  };

  if (!loading && !journyData?.length) return null;

  return (
    <section className="m-section" id="routes">
      <Container>
        <div className="m-section-head m-section-head__row" data-reveal>
          <div style={{ maxWidth: 640 }}>
            <p className="m-kicker">Where buses go</p>
            <h2 className="m-h2" style={{ marginTop: 10 }}>{journyHeader?.title || "Where are you going?"}</h2>
            {journyHeader?.sub_title && <p className="m-lead" style={{ marginTop: 14 }}>{journyHeader.sub_title}</p>}
          </div>
          <div className="m-rail-nav">
            <button type="button" className="m-icon-btn" aria-label="Previous routes" onClick={() => scrollRail(-1)}>
              <Icon name="arrowLeft" />
            </button>
            <button type="button" className="m-icon-btn" aria-label="More routes" onClick={() => scrollRail(1)}>
              <Icon name="arrow" />
            </button>
          </div>
        </div>

        <div
          className="m-rail"
          ref={rail}
          data-reveal
          onMouseEnter={() => (paused.current = true)}
          onMouseLeave={() => (paused.current = false)}
          onFocus={() => (paused.current = true)}
          onBlur={() => (paused.current = false)}
          onTouchStart={() => (paused.current = true)}
          onTouchEnd={() => setTimeout(() => (paused.current = false), 6000)}
        >
          {loading
            ? [0, 1, 2, 3].map((i) => <div key={i} className="m-skel" style={{ aspectRatio: "4 / 5", borderRadius: 24 }} />)
            : journyData.map((item, i) => (
                <button
                  type="button"
                  key={item.id}
                  className={`m-route m-route--v2 ${busyId === item.id ? "is-loading" : ""}`}
                  aria-label={`${showLatestTrip(item.pick_location_id, item.drop_location_id)}, from ${money(item.adult_fair)}`}
                  onClick={() => handleBooking(item)}
                  data-haptic="medium"
                >
                  <div
                    className={`m-route__img ${routeImage(item) ? "" : "m-route__img--art"}`}
                    style={routeImage(item) ? undefined : { "--hue": (i * 47) % 360 }}
                  >
                    {routeImage(item) && <img src={routeImage(item)} alt="" loading="lazy" decoding="async" width="640" height="800" />}
                  </div>
                  <div className="m-route__top">
                    <span className="m-route__chip">
                      <Icon name="bus" /> {stopsLabel(item)}
                    </span>
                    <span className="m-route__go" aria-hidden="true">
                      <Icon name={busyId === item.id ? "clock" : "arrow"} />
                    </span>
                  </div>
                  <div className="m-route__info">
                    <span className="m-route__from">
                      <i /> {cityName(item.pick_location_id)}
                    </span>
                    <b className="m-route__to">
                      <i /> {cityName(item.drop_location_id)}
                    </b>
                    <span className="m-route__price">
                      from <b>{money(item.adult_fair)}</b>
                    </span>
                  </div>
                </button>
              ))}
        </div>
      </Container>
    </section>
  );
};

export default Journy;
