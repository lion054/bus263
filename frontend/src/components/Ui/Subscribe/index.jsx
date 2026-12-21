import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import Container from "../../../bootstrap/Container/";
import Icon from "../Icon";

const Subscribe = () => {
  const { webSettingData, languageData } = useSelector((state) => state.busLists);
  const lang = webSettingData?.language;
  const [header, setHeader] = useState({});
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | busy | done

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.REACT_APP_API_DOMAIN}/subscribe`)
      .then((r) => r.json())
      .then((res) => alive && setHeader(res?.data?.[0] || {}))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    try {
      const formData = new FormData();
      formData.append("email", email);
      const response = await fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/website/emails/subscrib`, {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      if (result?.status === "success") {
        setEmail("");
        setState("done");
        toast.success("You're subscribed — watch your inbox for deals.");
      } else {
        setState("idle");
        toast.error(result?.message || "Could not subscribe. Please check your email.");
      }
    } catch (err) {
      setState("idle");
      toast.error("Could not subscribe right now. Please try again.");
    }
  };

  return (
    <section className="m-section" style={{ paddingTop: 0 }} id="subscribe">
      <Container>
        <div className="m-band" data-reveal="zoom">
          <div className="m-band__grid" style={{ gridTemplateColumns: "1fr" }}>
            <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto" }}>
              <h2 className="m-h2">{header.title || "Get route deals first"}</h2>
              {header.sub_title && <p className="m-lead" style={{ marginTop: 14 }}>{header.sub_title}</p>}
              <form className={`m-subscribe ${state === "done" ? "is-done" : ""}`} style={{ marginLeft: "auto", marginRight: "auto" }} onSubmit={handleSubmit}>
                <input
                  type="email"
                  required
                  name="email"
                  aria-label="Email address"
                  placeholder={languageData?.subscribe_component_input?.[lang] || "you@example.com"}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === "done") setState("idle");
                  }}
                />
                <button type="submit" className="m-btn" disabled={state === "busy"} data-haptic="medium">
                  {state === "done" ? <Icon name="check" /> : null}
                  {state === "busy" ? "…" : languageData?.subscribe_component_bnt?.[lang] || "Subscribe"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default Subscribe;
