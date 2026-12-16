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
import { OPERATORS } from "../../lib/operators";

// Admin content is often typed in CAPS ("BOOK YOUR BUS TICKET"); show it in sentence case.
export const sentence = (str = "") =>
  str && str === str.toUpperCase() ? str.charAt(0) + str.slice(1).toLowerCase() : str;

const FEATURES = [
  { icon: "seat", title: "Pick your seat", text: "Live seat map, no surprises" },
  { icon: "card", title: "Secure payments", text: "Safe, encrypted checkout" },
  { icon: "ticket", title: "Instant e-ticket", text: "Straight to your phone" },
  { icon: "search", title: "Track your trip", text: "Anytime, with your ticket number" },
];

const Operators = () => (
  <section className="m-section m-ops" id="operators">
    <Container>
      <div className="m-section-head" data-reveal>
        <p className="m-kicker">Our operators</p>
        <h2 className="m-h2" style={{ marginTop: 10 }}>Trusted coach companies, one place to book</h2>
      </div>
      <ul className="m-ops__grid" data-reveal>
        {OPERATORS.map((o) => (
          <li key={o.name} className={`m-ops__item${o.dark ? " is-dark" : ""}`}>
            <img src={o.logo} alt={`${o.name} logo`} loading="lazy" decoding="async" />
            <span>{o.name}</span>
          </li>
        ))}
      </ul>
    </Container>
  </section>
);

const HomeHero = ({ locationRef, setFilterBus }) => {
  return (
    <>
      <section className="m-hero m-hero--photo">
        <div className="m-hero__media" aria-hidden="true">
          <img src="/img/places/hero.webp" alt="" fetchpriority="high" decoding="async" />
        </div>
        <Container className="m-hero__main">
          <div className="m-hero__split">
            <div className="m-hero__copy">
              <p className="m-eyebrow">
                <i /> Buses · Flights · Trains · Car hire · Passes
              </p>
              <h1 className="m-h1">Every journey, one ticket away.</h1>
              <p className="m-lead">Bus tickets, trains, car hire with or without a chauffeur, city passes and flights. Compare departures, pick your seat and go.</p>
            </div>
            <div className="m-hero__panel">
              <SearchForm locationRef={locationRef} setFilterBus={setFilterBus} />
            </div>
          </div>
        </Container>
        <FeatureStrip />
      </section>

    </>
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
      <Destinations />
      <Journy />
      <Operators />
      <Work />
      <Testimonial />
      <MobileApp />
      <Blog />
    </Layout>
  );
};
