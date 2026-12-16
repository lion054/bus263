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

  return (
    <footer className="m-footer">
      <Container>
        <div className="m-footer__grid">
          <div className="m-footer__brand">
            <Link to="/" aria-label="Home">
              <img className="m-footer__logo" src={webSettingData?.footerlogo || "/brand/bus263-logo-web.png"} alt="BUS263 · Navigate Africa" height="56" />
            </Link>
            <p>Buses, trains, car hire with or without a chauffeur, city bus passes and flights across Zimbabwe and the SADC region.</p>
            <p style={{ marginTop: 10, fontSize: 12 }}>Place search © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>OpenStreetMap</a> contributors · Photos from <a href="https://unsplash.com/?utm_source=bus&utm_medium=referral" target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>Unsplash</a> (<a href="/img/places/credits.json" style={{ color: "inherit" }}>credits</a>)</p>
            {(ios || droid) && (
              <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
                {ios && (
                  <a href={appDataAction.button_one_link} target="_blank" rel="noreferrer" aria-label="App Store">
                    <img src={apple} alt="App Store" style={{ height: 40 }} />
                  </a>
                )}
                {droid && (
                  <a href={appDataAction.button_two_link} target="_blank" rel="noreferrer" aria-label="Google Play">
                    <img src={android} alt="Google Play" style={{ height: 40 }} />
                  </a>
                )}
              </div>
            )}
          </div>

          <div>
            <h4>Travel</h4>
            <ul>
              <li><Link to="/">Bus tickets</Link></li>
              <li><Link to="/trains">Trains</Link></li>
              <li><Link to="/cars">Car hire</Link></li>
              <li><Link to="/passes">Bus passes</Link></li>
              <li><Link to="/track-request">Track a request</Link></li>
            </ul>
          </div>

          <div>
            <h4>Company</h4>
            <ul>
              <li><Link to="/about">{t("footer_top_about_button", "About")}</Link></li>
              <li><Link to="/blog">{t("footer_top_blog_button", "Blog")}</Link></li>
              <li><Link to="/faq">{t("footer_top_FAQ_button", "FAQ")}</Link></li>
              <li><Link to="/contact-us">{t("footer_top_contact_button", "Contact")}</Link></li>
              <li><Link to="/privacy">{t("footer_top_privacy_button", "Privacy")}</Link></li>
              <li><Link to="/refund-policy">{t("refund_policy", "Refund policy")}</Link></li>
              <li><Link to="/terms-and-condition">{t("footer_top_terms_button", "Terms")}</Link></li>
            </ul>
          </div>

          <div>
            <h4>Get in touch</h4>
            <div className="m-footer__contact">
              {contactInfoData?.contact && (
                <div><Icon name="phone" /> <a href={`tel:${contactInfoData.contact.replace(/[^\d+]/g, "")}`}>{contactInfoData.contact}</a></div>
              )}
              {contactInfoData?.email && (
                <div><Icon name="mail" /> <a href={`mailto:${contactInfoData.email}`} style={{ textTransform: "none" }}>{contactInfoData.email}</a></div>
              )}
              {contactInfoData?.opentime && (
                <div><Icon name="clock" /> {contactInfoData.opentime}</div>
              )}
              {contactInfoData?.address && (
                <div><Icon name="pin" /> {contactInfoData.address}</div>
              )}
            </div>
          </div>
        </div>

        <div className="m-footer__bottom">
          <span>
            &copy; {year} {webSettingData?.copyright} · Built by{" "}
            <a className="m-footer__by" href="https://peachpy.cloud" target="_blank" rel="noopener" aria-label="Peachpy">
              <img src="/brand/peachpy.png" alt="Peachpy" width="62" height="17" />
            </a>
          </span>
          {social?.length > 0 && (
            <div className="m-social">
              {social.map((s) => (
                <a key={s.id} href={withScheme(s.link)} target="_blank" rel="noopener noreferrer" aria-label={`Bus on ${(s.link.match(/(instagram|x\.com|twitter|facebook|youtube|tiktok|linkedin)/i) || ["social media"])[0].replace(".com", "")}`}>
                  {socialIcon(s.link) || <img src={s.image_path} alt="" />}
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
