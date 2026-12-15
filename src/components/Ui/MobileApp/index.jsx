import React, { useEffect, useState } from "react";
import android from "../../../assets/images/android.png";
import apple from "../../../assets/images/ios-1.png";
import Container from "../../../bootstrap/Container/";

const MobileApp = () => {
  const [app, setApp] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.REACT_APP_API_DOMAIN}/app`)
      .then((res) => res.json())
      .then((result) => alive && result.status === "success" && setApp(result?.data[0]))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!app) return null;
  const ios = app.button_one_status != 0 && app.button_one_link; // eslint-disable-line eqeqeq
  const droid = app.button_two_status != 0 && app.button_two_link; // eslint-disable-line eqeqeq

  return (
    <section className="m-section" id="app">
      <Container>
        <div className="m-band" data-reveal="zoom">
          <div className="m-band__grid">
            <div>
              <p className="m-kicker" style={{ color: "#fff", opacity: 0.8 }}>Mobile app</p>
              <h2 className="m-h2" style={{ marginTop: 10 }}>{app.title}</h2>
              <div className="m-lead" style={{ marginTop: 16 }} dangerouslySetInnerHTML={{ __html: app.sub_title }} />
              {(ios || droid) && (
                <div className="m-stores">
                  {ios && (
                    <a className="m-store" href={app.button_one_link} target="_blank" rel="noreferrer" aria-label="Download on the App Store">
                      <img src={apple} alt="App Store" />
                    </a>
                  )}
                  {droid && (
                    <a className="m-store" href={app.button_two_link} target="_blank" rel="noreferrer" aria-label="Get it on Google Play">
                      <img src={android} alt="Google Play" />
                    </a>
                  )}
                </div>
              )}
            </div>
            {app.image && (
              <div className="m-band__media">
                <img src={app.image} alt="" loading="lazy" />
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
};

export default MobileApp;
