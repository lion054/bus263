import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../../../bootstrap/Container/";
import { userImageFallback } from "../../../utils/fallbackImgHandlers.js";
import { excerpt } from "../../../utils/text";
import Icon from "../Icon";

const Testimonial = () => {
  const [header, setHeader] = useState({});
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`${process.env.REACT_APP_API_DOMAIN}/testiimonial`).then((r) => r.json()).catch(() => null),
      fetch(`${process.env.REACT_APP_API_DOMAIN}/comments`).then((r) => r.json()).catch(() => null),
    ]).then(([h, c]) => {
      if (!alive) return;
      setHeader(h?.data?.[0] || {});
      setItems(Array.isArray(c?.data) ? c.data : []);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // no reviews yet → hide the section instead of an empty carousel
  if (!loaded || !items.length) return null;

  return (
    <section className="m-section m-section--line" id="reviews">
      <Container>
        <div className="m-section-head m-section-head__row" data-reveal>
          <div style={{ maxWidth: 640 }}>
            <p className="m-kicker">Reviews</p>
            <h2 className="m-h2" style={{ marginTop: 10 }}>{header.title || "Travellers love the ride"}</h2>
            {header.sub_title && <p className="m-lead" style={{ marginTop: 14 }}>{header.sub_title}</p>}
          </div>
          <Link to="/all-review" className="m-link">
            All reviews <Icon name="arrow" />
          </Link>
        </div>

        <div className="m-quotes">
          {items.slice(0, 3).map((item, i) => (
            <figure key={item.id} className="m-quote" data-reveal style={{ "--i": i }}>
              <div className="m-quote__mark" aria-hidden="true">“</div>
              <blockquote>{excerpt(item.description, 220)}</blockquote>
              <figcaption>
                <img src={item.image} onError={userImageFallback} alt="" loading="lazy" />
                <div>
                  <b>{item.person_name}</b>
                  <span>{item.person_detail}</span>
                </div>
              </figcaption>
              <Link to={`/single-testimonial/${item.id}`} className="m-link" style={{ marginTop: 16, fontSize: 14 }}>
                Read story <Icon name="arrow" />
              </Link>
            </figure>
          ))}
        </div>
      </Container>
    </section>
  );
};

export default Testimonial;
