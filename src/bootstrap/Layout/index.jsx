import React, { useEffect } from "react";
import { useSelector } from "react-redux";
import { useHistory, useLocation } from "react-router-dom";
import Footer from "../../components/Ui/Footer";
import HeaderBottom from "../../components/Ui/Header/HeaderBottom";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import "./style.css";

// Turn the admin "contact" number into a wa.me id. Local Zimbabwe numbers (07xx…) get +263.
const toWhatsApp = (raw) => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `263${d.slice(1)}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
};

const Layout = (props) => {
  const {
    title,
    description = "",
    keywords = "",
    author = "",
    children,
    userProfileInfo,
    isLoading,
    className,
    ...others
  } = props;
  const { contactInfoData, webSettingData } = useSelector((s) => s.busLists);
  const history = useHistory();
  const { pathname } = useLocation();
  const wa = toWhatsApp(contactInfoData?.contact);
  const showDock = pathname === "/" || pathname === "/work" || pathname === "/blog";

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);

    // Before passing any props for the Layout component please check the relavant meta tags are available in the index.html file that is located in the public folder.
    title && (document.title = title);
    author && (document.querySelector('meta[name="author"]').content = author);
    description &&
      (document.querySelector('meta[name="description"]').content =
        description);
    keywords &&
      (document.querySelector('meta[name="keywords"]').content = keywords);
  }, [author, description, keywords, title]);

  useEffect(() => {
    document.body.classList.toggle("has-dock", showDock);
    return () => document.body.classList.remove("has-dock", "dock-visible");
  }, [showDock]);

  const goSearch = () => {
    if (pathname === "/") {
      document.getElementById("search")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      history.push("/#search");
    }
  };

  return (
    <main className={`m-page ${className || ""}`} {...others}>
      <HeaderBottom userProfileInfo={userProfileInfo} isLoading={isLoading} />

      {children}

      <Footer />

      {showDock && (
        <div className="m-dock">
          <button type="button" className="m-btn m-btn--block m-btn--lg" onClick={goSearch} data-haptic="medium">
            <Icon name="search" /> Find a bus
          </button>
        </div>
      )}
      {wa && (
        <a
          className="m-wa"
          href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi ${webSettingData?.apptitle || ""}, I need help with a booking.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          data-haptic="medium"
        >
          <WhatsAppGlyph />
        </a>
      )}
    </main>
  );
};

export default Layout;
