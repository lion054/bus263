import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../../../bootstrap/Container";
import { excerpt } from "../../../utils/text";
import { addServiceImageFallback } from "../../../utils/fallbackImgHandlers.js";
import Icon from "../Icon";

const Work = () => {
  const [header, setHeader] = useState({});
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`${process.env.REACT_APP_API_DOMAIN}/work`).then((r) => r.json()).catch(() => null),
      fetch(`${process.env.REACT_APP_API_DOMAIN}/work/articles`).then((r) => r.json()).catch(() => null),
    ]).then(([h, a]) => {
      if (!alive) return;
      setHeader(h?.data?.[0] || {});
      setArticles(Array.isArray(a?.data) ? a.data : []);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!loading && !articles.length) return null;

  return (
    <section className="m-section m-section--tint" id="how-it-works">
      <Container>
        <div className="m-section-head" data-reveal>
          <p className="m-kicker">How it works</p>
          <h2 className="m-h2" style={{ marginTop: 10 }}>{header.title || "Booking in three steps"}</h2>
          {header.sub_title && <p className="m-lead">{header.sub_title}</p>}
        </div>

        <div className="m-hairline m-hairline--3" data-reveal="zoom">
          {loading
            ? [0, 1, 2].map((i) => (
                <div key={i} className="m-step">
                  <div className="m-skel" style={{ height: 14, width: 30 }} />
                  <div className="m-skel m-step__img" />
                  <div className="m-skel" style={{ height: 18, width: "60%" }} />
                </div>
              ))
            : articles.slice(0, 3).map((item, i) => (
                <Link key={item.id} to={`/work/${item.id}`} className="m-step">
                  <span className="m-step__num">{String(i + 1).padStart(2, "0")}</span>
                  <img className="m-step__img" src={item.image} alt="" loading="lazy" onError={addServiceImageFallback} />
                  <h3 className="m-h3">{item.title}</h3>
                  <p>{excerpt(item.description, 120)}</p>
                  <span className="m-link">
                    {item.button_text || "Learn more"} <Icon name="arrow" />
                  </span>
                </Link>
              ))}
        </div>
      </Container>
    </section>
  );
};

export default Work;
