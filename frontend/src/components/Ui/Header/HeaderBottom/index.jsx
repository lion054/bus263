import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useHistory, useLocation } from "react-router-dom";
import Popup from "reactjs-popup";
import "reactjs-popup/dist/index.css";
import Container from "../../../../bootstrap/Container/";
import TrackOrder from "../../TrackOrder";
import Icon from "../../Icon";

const HeaderBottom = ({ userProfileInfo, isLoading }) => {
  const { webSettingData, languageData } = useSelector((state) => state.busLists);
  const lang = webSettingData?.language;
  const t = (key, fallback) => languageData?.[key]?.[lang] || fallback;

  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(null);
  const history = useHistory();
  const { pathname } = useLocation();

  useEffect(() => {
    setToken(localStorage.getItem("token"));
  }, []);

  // close the mobile menu on navigation / Escape
  useEffect(() => setOpen(false), [pathname]);
  // lock page scroll while the menu is open
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { search } = useLocation();
  const links = [
    { to: "/?tab=bus", label: "Buses", tab: "bus" },
    { to: "/?tab=flight", label: "Flights", tab: "flight" },
    { to: "/?tab=train", label: "Trains", tab: "train", page: "/trains" },
    { to: "/?tab=car", label: "Car hire", tab: "car", page: "/cars" },
    { to: "/?tab=pass", label: "Passes", tab: "pass", page: "/passes" },
  ];
  const curTab = new URLSearchParams(search).get("tab") || "bus";
  const isActive = (l) =>
    l.tab ? (pathname === "/" && curTab === l.tab) || (l.page && pathname.startsWith(l.page)) || (l.tab === "bus" && /^\/(booking|checkout|connections)/.test(pathname)) : pathname.startsWith(l.to);
  const overHero = pathname === "/";
  const signedIn = token && userProfileInfo;
  const initial = (userProfileInfo?.first_name || "?").trim().charAt(0).toUpperCase();

  const trackTrigger = (
    <button type="button" className="m-nav__link">
      Track ticket
    </button>
  );

  const bookNow = () => {
    if (pathname === "/") {
      document.getElementById("search")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      history.push("/#search");
    }
  };

  return (
    <header className={`m-header ${overHero ? "is-over" : ""} ${open ? "is-menu" : ""}`}>
      <Container>
        <div className="m-header__bar">
          <Link to="/" className="m-header__logo" aria-label="Home">
            <img className="m-logo m-logo--dark" src={webSettingData?.headerlogo || "/brand/bus263-logo-web.png"} alt="BUS263 · Navigate Africa" height="48" />
            <img className="m-logo m-logo--light" src="/brand/bus263-logo-white-web.png" alt="" aria-hidden="true" height="48" />
          </Link>

          <nav className="m-nav" aria-label="Primary">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className={isActive(l) ? "is-active" : ""}>
                {l.label}
              </Link>
            ))}
            <Popup trigger={trackTrigger} position="bottom center" closeOnDocumentClick>
              <TrackOrder />
            </Popup>
            <Link to="/business" className={`m-nav__biz${pathname.startsWith("/business") ? " is-active" : ""}`}>
              For business
            </Link>
          </nav>

          <div className="m-header__actions">
            {!isLoading &&
              (signedIn ? (
                <Link to="/tickets" className="m-user m-hide-sm">
                  <span className="m-avatar">{initial}</span>
                  {userProfileInfo?.first_name}
                </Link>
              ) : (
                <Link to="/login" className="m-btn m-btn--ghost m-hide-sm" style={{ padding: "9px 16px" }}>
                  {t("navigation_login_button", "Log in")}
                </Link>
              ))}
            <button type="button" className="m-btn" style={{ padding: "10px 16px" }} onClick={bookNow} data-haptic="medium">
              Book a seat
            </button>
            <button type="button" className={`m-burger ${open ? "is-open" : ""}`} aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-haptic="selection">
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </Container>

      <div className={`m-menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <div className="m-menu__scrim" onClick={() => setOpen(false)} />
        <nav className="m-menu__panel" aria-label="Menu">
          <div className="m-menu__head">
            <img src="/brand/bus263-logo-web.png" alt="BUS263" height="34" />
            <button type="button" className="m-menu__close" onClick={() => setOpen(false)} aria-label="Close menu" tabIndex={open ? 0 : -1}>
              ✕
            </button>
          </div>

          <p className="m-menu__kicker">Book</p>
          <div className="m-menu__tiles">
            {[
              { to: "/?tab=bus", label: "Buses", icon: "bus" },
              { to: "/?tab=flight", label: "Flights", icon: "plane" },
              { to: "/?tab=train", label: "Trains", icon: "train" },
              { to: "/?tab=car", label: "Car hire", icon: "car" },
              { to: "/passes", label: "Passes & transfers", icon: "pass" },
              { to: "/ticket-tracking", label: "Track ticket", icon: "ticket" },
            ].map((l) => (
              <Link key={l.to} to={l.to} className="m-menu__tile" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
                <span className="m-menu__icon">
                  <Icon name={l.icon} />
                </span>
                <b>{l.label}</b>
              </Link>
            ))}
          </div>

          <Link to="/business" className="m-menu__biz" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} style={{ backgroundImage: "linear-gradient(120deg, rgb(2 6 23 / .86), rgb(2 6 23 / .55)), url(/img/business/coach-road-sm.webp)" }}>
            <span>
              <b>Bus263 for Business</b>
              <small>Sell your bus seats, hire cars and passes on Bus263</small>
            </span>
            <Icon name="arrow" />
          </Link>

          <p className="m-menu__kicker">More</p>
          <div className="m-menu__list">
            <Link to="/blog" tabIndex={open ? 0 : -1}>
              Travel guides <Icon name="arrow" />
            </Link>
            <Link to="/faq" tabIndex={open ? 0 : -1}>
              Help &amp; FAQ <Icon name="arrow" />
            </Link>
            <Link to="/about" tabIndex={open ? 0 : -1}>
              About us <Icon name="arrow" />
            </Link>
            {signedIn ? (
              <Link to="/tickets" tabIndex={open ? 0 : -1}>
                <span className="m-menu__me">
                  <span className="m-avatar">{initial}</span> My tickets
                </span>{" "}
                <Icon name="arrow" />
              </Link>
            ) : (
              <Link to="/login" tabIndex={open ? 0 : -1}>
                {t("navigation_login_button", "Log in")} <Icon name="arrow" />
              </Link>
            )}
          </div>

          <div className="m-menu__foot">
            <button
              type="button"
              className="m-menu__book"
              onClick={() => {
                setOpen(false);
                bookNow();
              }}
              tabIndex={open ? 0 : -1}
            >
              Book a seat
            </button>
            <div className="m-menu__help">
              <a href="tel:+263777749798" tabIndex={open ? 0 : -1}>
                <Icon name="phone" /> Call
              </a>
              <a href="https://wa.me/263777749798" target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1}>
                <Icon name="headset" /> WhatsApp
              </a>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default HeaderBottom;
