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
    { to: "/contact-us", label: "Contact" },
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
    <header className={`m-header ${overHero ? "is-over" : ""}`}>
      <Container>
        <div className="m-header__bar">
          <Link to="/" className="m-header__logo" aria-label="Home">
            <img className="m-logo m-logo--dark" src={webSettingData?.headerlogo || "/brand/bus263-logo.png"} alt={webSettingData?.logotext || "bus263"} height="40" />
            <img className="m-logo m-logo--light" src="/brand/bus263-logo-white.png" alt="" aria-hidden="true" width="133" height="40" />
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
            <button
              type="button"
              className={`m-burger ${open ? "is-open" : ""}`}
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              data-haptic="selection"
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </Container>

      <nav className={`m-mobile-nav ${open ? "is-open" : ""}`} aria-label="Mobile" aria-hidden={!open}>
        <Container>
          <div className="m-mobile-nav__inner">
            {[...links, { to: "/blog", label: t("navigation_blog_button", "Blog") }].map((l) => (
              <Link key={l.to} to={l.to} tabIndex={open ? 0 : -1}>
                {l.label} <Icon name="arrow" style={{ width: 16, height: 16, color: "#94a3b8" }} />
              </Link>
            ))}
            <Link to="/ticket-tracking" tabIndex={open ? 0 : -1}>
              {t("navigation_track_button", "Track ticket")} <Icon name="ticket" style={{ width: 16, height: 16, color: "#94a3b8" }} />
            </Link>
            {signedIn ? (
              <Link to="/tickets" tabIndex={open ? 0 : -1}>
                {userProfileInfo?.first_name} <span className="m-avatar">{initial}</span>
              </Link>
            ) : (
              <Link to="/login" tabIndex={open ? 0 : -1}>
                {t("navigation_login_button", "Log in")} <Icon name="arrow" style={{ width: 16, height: 16, color: "#94a3b8" }} />
              </Link>
            )}
          </div>
        </Container>
      </nav>
    </header>
  );
};

export default HeaderBottom;
