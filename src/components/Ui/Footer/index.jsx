import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import android from "../../../assets/images/android.png";
import apple from "../../../assets/images/ios-1.png";
import Container from "../../../bootstrap/Container/";
import Icon from "../Icon";

const withScheme = (link = "") => (/^https?:\/\//i.test(link) ? link : `https://${link}`);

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
              <img className="m-footer__logo" src={webSettingData?.footerlogo || "/brand/bus263-logo.png"} alt={webSettingData?.logotext || "bus263"} height="38" />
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
            <a className="m-footer__by" href="https://peachpy.cloud" target="_blank" rel="noopener">
              Peachpy
            </a>
          </span>
          {social?.length > 0 && (
            <div className="m-social">
              {social.map((s) => (
                <a key={s.id} href={withScheme(s.link)} target="_blank" rel="noopener noreferrer" aria-label={`Bus on ${(s.link.match(/(instagram|x\.com|twitter|facebook|youtube|tiktok|linkedin)/i) || ["social media"])[0].replace(".com", "")}`}>
                  <img src={s.image_path} alt="" />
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
