import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useHistory, useParams } from "react-router";
import calendarIcon from "../../../src/assets/images/calender.svg";
import Col from "../../bootstrap/Col";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Row from "../../bootstrap/Row";
import { Color } from "../../color";
import Card from "../../components/Ui/Card";
import SocialMedia from "../../components/Ui/SocialMedia";
import {
  BlogImage,
  BlogPageHeaderWrapper,
  BlogWrapper,
  CalendarImage,
  CalendarWrapper,
  Date,
  PersonWrapper,
  PopularCalendarImage,
  PopularCalendarWrapper,
  PopularDate,
  PopularHeader,
  PopularImage,
  PopularTextWrapper,
  PopularTitle,
  PopularWrapper,
  RelatedPostTitle,
  RelatedPostWrapper,
  RightSideTop,
  RightSideUl,
  RightSideUlLi,
  SingleBlogDescription,
  SingleBlogHeader,
  SingleRelatedPost,
  Socialmedia,
  SocialmediaShareText,
} from "./SingleBlog.styles";

const SingleBlog = () => {
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );
  const [blogs, setBlogs] = useState([]);
  const [singleBlog, setSingleBlog] = useState([]);
  const [width, setWidth] = useState();
  const innerWidth = window.innerWidth;
  const { id } = useParams();
  const history = useHistory();
  const [userProfileInfo, setUserProfileInfo] = useState(null);

  useEffect(() => {
    setUserProfileInfo(JSON.parse(localStorage.getItem("userProfileInfo")));
  }, []);

  useEffect(() => {
    setWidth(innerWidth);
  }, [width]);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_DOMAIN}/blogs/${id}`)
      .then((res) => res.json())
      .then((data) => setSingleBlog(data.data));
  }, [id]);
  const prettyBlogDate = (d) => {
    const x = d ? new window.Date(String(d).replace(" ", "T")) : null;
    return x && !isNaN(x) ? x.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  };
  const readMins = (html) => Math.max(1, Math.round(String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200));
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const [copied, setCopied] = useState(false);
  const copyLink = () => {
    try { navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) {}
  };
  const others = (Array.isArray(blogs) ? blogs : []).filter((b) => String(b.id) !== String(singleBlog?.id));
  const open = (bid) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    clickHandelar(bid);
  };
  const clickHandelar = (singleId) => {
    history.push(`/blog/details/${singleId}`);
    fetch(`${process.env.REACT_APP_API_DOMAIN}/blogs/${singleId}`)
      .then((res) => res.json())
      .then((data) => setSingleBlog(data.data));
  };
  const relatedHandelar = (relatedId) => {
    history.push(`/blog/details/${relatedId}`);
    fetch(`${process.env.REACT_APP_API_DOMAIN}/blogs/${relatedId}`)
      .then((res) => res.json())
      .then((data) => setSingleBlog(data.data));
  };
  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_DOMAIN}/blogs`)
      .then((res) => res.json())
      .then((data) => setBlogs(data.data));
  }, [id]);

  return (
    <Layout title={singleBlog?.title || "Blog"} description={singleBlog?.description ? String(singleBlog.description).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) : undefined} userProfileInfo={userProfileInfo}>
      <nav className="m-art__crumbs" aria-label="Breadcrumb">
        <Container>
          <a href="/">Home</a> <span>›</span> <a href="/blog">Travel guides</a>
        </Container>
      </nav>
      <Container>
        <div className="m-art">
          <article className="m-art__main">
            <p className="m-art__meta">
              Travel guide{singleBlog?.created_at ? ` · ${prettyBlogDate(singleBlog.created_at)}` : ""} · {readMins(singleBlog?.description)} min read
            </p>
            <h1 className="m-art__title">{singleBlog?.title}</h1>
            {singleBlog?.image && <img className="m-art__cover" src={singleBlog.image} alt="" />}
            <div className="m-prose m-art__body" dangerouslySetInnerHTML={{ __html: singleBlog?.description || "" }} />

            <div className="m-art__share">
              <span>Share this guide</span>
              <a href={`https://wa.me/?text=${encodeURIComponent(`${singleBlog?.title || ""} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
              <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(singleBlog?.title || "")}`} target="_blank" rel="noopener noreferrer">X</a>
              <button type="button" onClick={copyLink}>{copied ? "Link copied" : "Copy link"}</button>
            </div>

            {others.length > 0 && (
              <section className="m-art__more">
                <h2>Keep reading</h2>
                <div className="m-art__grid">
                  {others.slice(0, 3).map((item) => (
                    <button type="button" className="m-gcard" key={item.id} onClick={() => open(item.id)}>
                      <span className="m-gcard__img">{item.image && <img src={item.image} alt="" loading="lazy" />}</span>
                      <span className="m-gcard__body">
                        <small>{prettyBlogDate(item.created_at)}</small>
                        <b>{item.title}</b>
                        <span className="m-gcard__more">Read guide →</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </article>

          <aside className="m-art__side">
            <div className="m-art__sideIn">
              <h2>More travel guides</h2>
              <ul>
                {others.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => open(item.id)}>
                      <span className="m-art__thumb">{item.image && <img src={item.image} alt="" loading="lazy" />}</span>
                      <span>
                        <b>{item.title}</b>
                        <small>{prettyBlogDate(item.created_at)}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <a className="m-art__cta" href="/">
                <b>Ready to travel?</b>
                <span>Compare buses and book your seat →</span>
              </a>
            </div>
          </aside>
        </div>
      </Container>
    </Layout>
  );
};

export default SingleBlog;
