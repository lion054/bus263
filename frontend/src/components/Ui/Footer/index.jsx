import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import android from "../../../assets/images/android.png";
import apple from "../../../assets/images/ios-1.png";
import Container from "../../../bootstrap/Container/";
import Icon from "../Icon";

const withScheme = (link = "") => (/^https?:\/\//i.test(link) ? link : `https://${link}`);

// brand glyphs (24×24, currentColor) picked from the link; falls back to the admin image
const SOCIAL_PATHS = {
  instagram: "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.6a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4zm0 8.6a3.4 3.4 0 1 1 0-6.8 3.4 3.4 0 0 1 0 6.8zm5.4-9.9a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z",
  x: "M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8.1L2.2 3h6.2l4.3 5.7L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z",
  facebook: "M13.5 21v-7.7h2.6l.4-3h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z",
  youtube: "M21.6 7.2c-.2-.9-.9-1.6-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4c-.9.2-1.6.9-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8c.2.9.9 1.6 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z",
  tiktok: "M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.4 7.4 0 0 0 4.3 1.4V7.3a4.3 4.3 0 0 1-3.2-1.5z",
};
const socialIcon = (link = "") => {
  const m = (link.match(/instagram|x\.com|twitter|facebook|youtube|tiktok/i) || [])[0]?.toLowerCase();
  const key = m === "x.com" || m === "twitter" ? "x" : m;
  const d = key && SOCIAL_PATHS[key];
  return d ? (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  ) : null;
};

function Footer() {
  const { webSettingData, contactInfoData, appDataAction, languageData } = useSelector((s) => s.busLists);
  const lang = webSettingData?.language;
  const t = (key, fallback) => languageData?.[key]?.[lang] || fallback;
  const [social, setSocial] = useState([]);

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/website/seetings/social/media`)
      .then((r) => r.json())
      .then((res) => alive && res?.status === "success" && setSocial(res.data || []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const ios = appDataAction?.button_one_status != 0 && appDataAction?.button_one_link; // eslint-disable-line eqeqeq
  const droid = appDataAction?.button_two_status != 0 && appDataAction?.button_two_link; // eslint-disable-line eqeqeq
  const year = new Date().getFullYear();

  const phone = contactInfoData?.contact ? contactInfoData.contact.replace(/[^\d+]/g, "") : "";
  const wa = phone.replace(/^\+/, "");

  return (
    <footer className="m-foot">
      <Container>
        <div className="m-foot__cta">
          <div>
            <p className="m-foot__kicker">Where to next?</p>
            <h2>Book your seat in a minute. Travel with confidence.</h2>
          </div>
          <div className="m-foot__ctaBtns">
            <Link to="/#search" className="m-foot__primary">Find a bus</Link>
            {phone && <a className="m-foot__ghost" href={`tel:${phone}`}>Call us</a>}
            {wa && <a className="m-foot__ghost" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          </div>
        </div>

        <div className="m-foot__grid">
          <div className="m-foot__brand">
            <Link to="/" aria-label="Home">
              <img className="m-foot__logo" src="/brand/bus263-logo-white-web.png" alt="BUS263 · Navigate Africa" height="48" />
            </Link>
            <p>Buses, trains, car hire, transfers, passes and flights across Zimbabwe and Southern Africa, booked in one place.</p>
            {(ios || droid) && (
              <div className="m-foot__apps">
                {ios && (
                  <a href={appDataAction.button_one_link} target="_blank" rel="noreferrer" aria-label="App Store">
                    <img src={apple} alt="Download on the App Store" />
                  </a>
                )}
                {droid && (
                  <a href={appDataAction.button_two_link} target="_blank" rel="noreferrer" aria-label="Google Play">
                    <img src={android} alt="Get it on Google Play" />
                  </a>
                )}
              </div>
            )}
          </div>

          <nav className="m-foot__col" aria-label="Travel">
            <h4>Travel</h4>
            <Link to="/">Bus tickets</Link>
            <a href="/bus">Bus routes &amp; timetables</a>
            <Link to="/trains">Trains</Link>
            <Link to="/cars">Car hire</Link>
            <Link to="/passes">Passes &amp; transfers</Link>
            <Link to="/ticket-tracking">Track a ticket</Link>
          </nav>

          <nav className="m-foot__col" aria-label="Popular bus routes">
            <h4>Popular routes</h4>
            <a href="/bus/harare-to-bulawayo">Harare to Bulawayo</a>
            <a href="/bus/bulawayo-to-harare">Bulawayo to Harare</a>
            <a href="/bus/harare-to-johannesburg">Harare to Johannesburg</a>
            <a href="/bus/harare-to-mutare">Harare to Mutare</a>
            <a href="/bus/bulawayo-to-victoria-falls">Bulawayo to Victoria Falls</a>
            <a href="/bus/harare-to-victoria-falls">Harare to Victoria Falls</a>
          </nav>

          <nav className="m-foot__col" aria-label="Company">
            <h4>Company</h4>
            <Link to="/about">{t("footer_top_about_button", "About")}</Link>
            <Link to="/blog">Travel guides</Link>
            <Link to="/business">Bus companies: sell on Bus263</Link>
            <Link to="/operators">Drivers &amp; car hire partners</Link>
            <Link to="/faq">{t("footer_top_FAQ_button", "FAQ")}</Link>
            <Link to="/refund-policy">{t("refund_policy", "Refund policy")}</Link>
            <Link to="/terms-and-condition">{t("footer_top_terms_button", "Terms")}</Link>
            <Link to="/privacy">{t("footer_top_privacy_button", "Privacy")}</Link>
          </nav>

          <div className="m-foot__col m-foot__contact">
            <h4>Help, 7 days</h4>
            {contactInfoData?.contact && (
              <a href={`tel:${phone}`}><Icon name="phone" /> {contactInfoData.contact}</a>
            )}
            {contactInfoData?.email && (
              <a href={`mailto:${contactInfoData.email}`}><Icon name="mail" /> {contactInfoData.email}</a>
            )}
            {contactInfoData?.opentime && (
              <span><Icon name="clock" /> {contactInfoData.opentime}</span>
            )}
            {contactInfoData?.address && (
              <span><Icon name="pin" /> {contactInfoData.address}</span>
            )}
          </div>
        </div>

        <div className="m-foot__bottom">
          <span>
            &copy; {year} {webSettingData?.copyright || "Bus263"}
          </span>
          <span className="m-foot__powered">
            Powered by
            <a href="https://tanovaapp.com" target="_blank" rel="noopener noreferrer" aria-label="Tanova">
              <img src="/brand/tanova-white.png" alt="Tanova" height="18" />
            </a>
          </span>
          <span className="m-foot__credits">
            Photos: Wikimedia Commons &amp; Unsplash contributors · Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
          </span>
          {social?.length > 0 && (
            <div className="m-foot__social">
              {social.map((x) => (
                <a key={x.id} href={withScheme(x.link)} target="_blank" rel="noopener noreferrer" aria-label={`Bus263 on ${(x.link.match(/(instagram|x\.com|twitter|facebook|youtube|tiktok|linkedin)/i) || ["social media"])[0].replace(".com", "")}`}>
                  {socialIcon(x.link) || <img src={x.image_path} alt="" />}
                </a>
              ))}
            </div>
          )}
        </div>
      </Container>
    </footer>
  );
}

export default Footer;
