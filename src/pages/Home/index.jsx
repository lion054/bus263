import React, { useEffect, useRef, useState } from "react";
import HERO_PHOTOS from "../../lib/heroPhotos.json";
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
  { icon: "card", title: "Secure payments", text: "Safe, encrypted checkout" },
  { icon: "ticket", title: "Instant e-ticket", text: "Straight to your phone" },
  { icon: "search", title: "Track your trip", text: "Anytime, with your ticket number" },
];



const HERO_ORDER = ["victoria-falls", "johannesburg", "harare", "cape-town", "great-zimbabwe", "durban", "victoria-falls-bridge", "pretoria", "kariba"];
const HERO = HERO_ORDER.map((slug) => HERO_PHOTOS.find((p) => p.slug === slug)).filter(Boolean);

/* Rotating destination wallpapers (Wikimedia Commons, free licences, credited). */
const HeroSlides = () => {
  const [slides, setSlides] = useState(null);
  useEffect(() => {
    let done = false;
    const use = (list) => { if (!done) { done = true; setSlides(list); } };
    const t = setTimeout(() => use(HERO), 1500);
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/mobility/hero`)
      .then((r) => r.json())
      .then((j) => use(j?.status === "success" && Array.isArray(j.data) && j.data.length ? j.data : HERO))
      .catch(() => use(HERO));
    return () => clearTimeout(t);
  }, []);
  if (!slides) return <div className="m-hero__media m-hero__slides" aria-hidden="true" />;
  return <HeroSlideShow slides={slides} />;
};

/* Bundled photos have a small variant (-sm.webp); uploaded ones are used as is. */
const srcFor = (p) => p.image || `/img/hero/${p.slug}.webp`;
const srcSetFor = (p) => {
  const src = srcFor(p);
  return /^\/img\/hero\/.+\.webp$/.test(src) ? `${src.replace(/\.webp$/, "-sm.webp")} 1024w, ${src} 2048w` : undefined;
};

const HeroSlideShow = ({ slides }) => {
  const HERO = slides;
  // A different photo on every reload (never the same one twice in a row).
  const [first] = useState(() => {
    let last = -1;
    try { last = Number(localStorage.getItem("heroLast") ?? -1); } catch (e) {}
    let n = Math.floor(Math.random() * HERO.length);
    if (HERO.length > 1 && n === last) n = (n + 1) % HERO.length;
    try { localStorage.setItem("heroLast", String(n)); } catch (e) {}
    return n;
  });
  const [i, setI] = useState(first);
  const [ready, setReady] = useState(() => new Set([first]));
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      setI((n) => {
        const next = (n + 1) % HERO.length;
        setReady((r) => new Set([...r, next, (next + 1) % HERO.length]));
        return next;
      });
    }, 7000);
    return () => clearInterval(t);
  }, []);
  const cur = HERO[i];
  return (
    <>
      <div className="m-hero__media m-hero__slides" aria-hidden="true">
        {HERO.map((p, k) =>
          ready.has(k) || k === (first + 1) % HERO.length ? (
            <img
              key={p.id || p.slug}
              className={k === i ? "is-on" : ""}
              src={srcFor(p)}
              srcSet={srcSetFor(p)}
              sizes="100vw"
              alt=""
              decoding="async"
              fetchpriority={k === first ? "high" : "low"}
              loading={k === first ? "eager" : "lazy"}
            />
          ) : null
        )}
      </div>
      {cur && (
        <a className="m-hero__credit" href={cur.source || undefined} target="_blank" rel="noopener noreferrer">
          <b>{cur.place}</b>
          {cur.artist ? ` · Photo: ${String(cur.artist).replace(/ from .*$/, "")}${cur.license ? `, ${cur.license}` : ""}` : ""}
        </a>
      )}
    </>
  );
};

const HomeHero = ({ locationRef, setFilterBus }) => {
  return (
    <>
      <section className="m-hero m-hero--photo">
        <HeroSlides />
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
      <Work />
      <Testimonial />
      <MobileApp />
      <Blog />
    </Layout>
  );
};
