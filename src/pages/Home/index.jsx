import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Layout from "../../bootstrap/Layout";
import Container from "../../bootstrap/Container";
import Blog from "../../components/Ui/Blog";
import Destinations from "../../components/Ui/Destinations";
import Icon from "../../components/Ui/Icon";
import Journy from "../../components/Ui/Journy";
import MobileApp from "../../components/Ui/MobileApp";
import SearchForm from "../../components/Ui/SearchFrom";
import Testimonial from "../../components/Ui/Testimonial";
import Work from "../../components/Ui/Work";

// Admin content is often typed in CAPS ("BOOK YOUR BUS TICKET"); show it in sentence case.
export const sentence = (str = "") =>
  str && str === str.toUpperCase() ? str.charAt(0) + str.slice(1).toLowerCase() : str;

const FEATURES = [
  { icon: "seat", title: "Pick your seat", text: "Live seat map, no surprises" },
  { icon: "card", title: "Secure payments", text: "Pay online in USD" },
  { icon: "ticket", title: "Instant e-ticket", text: "Straight to your phone" },
  { icon: "search", title: "Track your trip", text: "Anytime, with your ticket number" },
];

const HomeHero = ({ locationRef, setFilterBus }) => {
  const { webSettingData } = useSelector((s) => s.busLists);
  const [hero, setHero] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.REACT_APP_API_DOMAIN}/hero`)
      .then((r) => r.json())
      .then((res) => alive && res?.status === "success" && setHero(res.data[0]))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="m-hero">
      <div className="m-hero__bg" />
      <div className="m-hero__grid" />
      <Container>
        <div className="m-hero__copy">
          <p className="m-eyebrow">
            <i /> Zimbabwe &amp; SADC bus tickets
          </p>
          <h1 className="m-h1">{hero ? sentence(hero.title) : <span className="m-skel" style={{ display: "inline-block", width: "70%", height: "1em" }} />}</h1>
          <p className="m-lead">{hero?.sub_title || "Victoria Falls, Harare, Bulawayo, Johannesburg and beyond — pick your seat and pay securely in USD."}</p>
          <div className="m-hero__trust">
            <span><Icon name="seat" /> Choose your seat</span>
            <span><Icon name="shield" /> Secure checkout</span>
            <span><Icon name="ticket" /> Instant e-ticket</span>
          </div>
        </div>

        <div className="m-hero__stage">
          <SearchForm locationRef={locationRef} setFilterBus={setFilterBus} />
          <div className="m-hero__photo" style={hero?.image ? { backgroundImage: `url(${hero.image})` } : undefined}>
            <div />
          </div>
        </div>
      </Container>
    </section>
  );
};

const FeatureStrip = () => (
  <section className="m-strip" aria-label="Why book with us">
    <Container>
      <div className="m-strip__grid">
        {FEATURES.map((f, i) => (
          <div className="m-strip__item" key={f.title} data-reveal style={{ "--i": i }}>
            <span className="m-strip__icon"><Icon name={f.icon} /></span>
            <div>
              <b>{f.title}</b>
              <small>{f.text}</small>
            </div>
          </div>
        ))}
      </div>
    </Container>
  </section>
);

export const Home = () => {
  const locationRef = useRef(null);
  const [userProfileInfo, setUserProfileInfo] = useState(null);
  const [, setFilterBus] = useState([]);
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const apiUrl = `${process.env.REACT_APP_API_MODULE_DOMAIN}/passangers/info`;

    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");

      const fetchData = async () => {
        try {
          setLoading(true);
          const response = await fetch(apiUrl, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });

          const result = await response.json();
          setLoading(false);

          if (result?.status === "success") {
            localStorage.setItem(
              "userProfileInfo",
              JSON.stringify(result?.data)
            );
            setUserProfileInfo(result?.data);
          } else if (result?.status === "fail") {
            localStorage.removeItem("userProfileInfo");
          }
        } catch (error) {
          setLoading(false);
          localStorage.removeItem("userProfileInfo");
        }
      };

      fetchData();
    }
  }, []);

  // "/#search" from other pages: bring the search card into view
  useEffect(() => {
    if (window.location.hash === "#search") {
      setTimeout(() => document.getElementById("search")?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
    }
  }, []);

  return (
    <Layout
      title={languageData?.home_tab_title?.[webSettingData?.language]}
      userProfileInfo={userProfileInfo}
      isLoading={loading}
    >
      <HomeHero locationRef={locationRef} setFilterBus={setFilterBus} />
      <FeatureStrip />
      <Destinations />
      <Journy />
      <Work />
      <Testimonial />
      <MobileApp />
      <Blog />
    </Layout>
  );
};
