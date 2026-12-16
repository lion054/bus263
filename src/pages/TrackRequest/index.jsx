import { useState } from "react";
import { useLocation } from "react-router-dom";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import Icon from "../../components/Ui/Icon";
import { money, prettyDateTime, trackRequest } from "../../lib/mobility";

const STEPS = ["new", "quoted", "confirmed", "completed"];
const LABEL = { new: "Received", quoted: "Price sent", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled" };

const TrackRequest = () => {
  const params = new URLSearchParams(useLocation().search);
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem("bus:customer") || "{}");
    } catch (e) {
      return {};
    }
  })();
  const [ref, setRef] = useState(params.get("ref") || "");
  const [phone, setPhone] = useState(saved.phone || "");
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      setRes((await trackRequest(ref, phone)).data);
    } catch (x) {
      setRes(null);
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const at = res ? STEPS.indexOf(res.status) : -1;

  return (
    <Layout title="Track your request">
      <section className="m-section">
        <Container>
          <div className="m-track">
            <p className="m-kicker">Cars · Trains · Passes · Flights</p>
            <h1 className="m-h2" style={{ marginTop: 10 }}>
              Track your request
            </h1>
            <form className="m-track__form" onSubmit={submit}>
              <label className="m-in">
                <span>Reference</span>
                <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="CAR-7F3K9Q" required />
              </label>
              <label className="m-in">
                <span>Phone used on the request</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" required />
              </label>
              <button className="m-btn m-btn--lg" disabled={busy}>
                <Icon name="search" /> {busy ? "Checking…" : "Check status"}
              </button>
            </form>
            {err && <p className="m-sheet__err">{err}</p>}
            {res && (
              <div className="m-track__card" data-reveal>
                <div className="m-track__head">
                  <div>
                    <small>{res.kind} request</small>
                    <b>{res.ref}</b>
                  </div>
                  <div className="m-track__amt">
                    <small>{res.quote != null ? "Your price" : "Estimate"}</small>
                    <b>{money(res.quote != null ? res.quote : res.estimate)}</b>
                  </div>
                </div>
                <p>{res.summary}</p>
                {res.status === "cancelled" ? (
                  <p className="m-sheet__err">This request was cancelled. Contact us if that's unexpected.</p>
                ) : (
                  <ol className="m-steps">
                    {STEPS.map((s, i) => (
                      <li key={s} className={i <= at ? "is-done" : ""}>
                        <i>{i <= at ? <Icon name="check" /> : i + 1}</i>
                        <span>{LABEL[s]}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <small className="m-track__time">Sent {prettyDateTime(res.created_at.replace(" ", "T"))}</small>
              </div>
            )}
          </div>
        </Container>
      </section>
    </Layout>
  );
};

export default TrackRequest;
