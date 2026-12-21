import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../../../bootstrap/Container/";
import Card from "../Card/index.jsx";
import Icon from "../Icon";

const Blog = () => {
  const [header, setHeader] = useState({});
  const [posts, setPosts] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`${process.env.REACT_APP_API_DOMAIN}/cms`).then((r) => r.json()).catch(() => null),
      fetch(`${process.env.REACT_APP_API_DOMAIN}/blogs`).then((r) => r.json()).catch(() => null),
    ]).then(([h, b]) => {
      if (!alive) return;
      setHeader(h?.data?.[0] || {});
      setPosts(Array.isArray(b?.data) ? b.data : []);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!loaded || !posts.length) return null;

  return (
    <section className="m-section m-section--tint" id="blog">
      <Container>
        <div className="m-section-head m-section-head__row" data-reveal>
          <div style={{ maxWidth: 640 }}>
            <p className="m-kicker">Travel notes</p>
            <h2 className="m-h2" style={{ marginTop: 10 }}>{header.title || "From the blog"}</h2>
            {header.sub_title && <p className="m-lead" style={{ marginTop: 14 }}>{header.sub_title}</p>}
          </div>
          <Link to="/blog" className="m-link">
            All articles <Icon name="arrow" />
          </Link>
        </div>
        <div className="m-cards">
          {posts.slice(0, 3).map((item, i) => (
            <div key={item.id} data-reveal style={{ "--i": i }}>
              <Card item={item} headerLength="60" descriptaionLength="110" url={`/blog/details/${item.id}`} />
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
};

export default Blog;
