import { useEffect, useMemo, useState } from "react";

/*
 * Pick-up and drop-off points for the towns the customer searched.
 * The API only returns points in those towns, so one point is chosen automatically;
 * with several, the first is pre-selected and the customer can switch.
 */
const clock = (t) => String(t || "").replace(/^0/, "").replace(/(\d)(AM|PM)$/i, "$1 $2");

const PointGroup = ({ label, points, chosen, onChoose, standName }) => {
  if (!points.length) {
    return (
      <div className="m-pts__group">
        <span className="m-pts__label">{label}</span>
        <p className="m-pts__none">The operator confirms the exact point with you.</p>
      </div>
    );
  }
  if (points.length === 1) {
    const p = points[0];
    return (
      <div className="m-pts__group">
        <span className="m-pts__label">{label}</span>
        <div className="m-pts__one">
          <span className="m-pts__tick" aria-hidden="true">✓</span>
          <div>
            <b>{p.detail || standName(p.stand_id)}</b>
            <small>{[standName(p.stand_id), clock(p.time)].filter(Boolean).join(" · ")}</small>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="m-pts__group" role="radiogroup" aria-label={label}>
      <span className="m-pts__label">{label}</span>
      {points.map((p) => {
        const on = chosen === p.id;
        return (
          <label key={p.id} className={`m-pts__opt${on ? " is-on" : ""}`}>
            <input type="radio" name={label} checked={on} onChange={() => onChoose(p)} />
            <span className="m-pts__dot" aria-hidden="true" />
            <div>
              <b>{p.detail || standName(p.stand_id)}</b>
              <small>{standName(p.stand_id)}</small>
            </div>
            <time>{clock(p.time)}</time>
          </label>
        );
      })}
    </div>
  );
};

const BoardingAndDropping = ({ id, tripId, setBoardingInfromation, setDroppingInformation }) => {
  const [boarding, setBoarding] = useState([]);
  const [dropping, setDropping] = useState([]);
  const [stands, setStands] = useState([]);
  const [pick, setPick] = useState(null);
  const [drop, setDrop] = useState(null);

  useEffect(() => {
    const api = process.env.REACT_APP_API_MODULE_DOMAIN;
    const get = (u) => fetch(u).then((r) => r.json()).then((d) => (Array.isArray(d?.data) ? d.data : [])).catch(() => []);
    get(`${api}/triplist/boardings/${tripId}?subtrip=${id || ""}`).then(setBoarding);
    get(`${api}/triplist/droppings/${tripId}?subtrip=${id || ""}`).then(setDropping);
    get(`${api}/stands`).then(setStands);
  }, [tripId, id]);

  const standName = useMemo(() => {
    const m = new Map(stands.map((s) => [s.id, s.name]));
    return (sid) => m.get(sid) || "";
  }, [stands]);

  const choose = (setter, setLocal) => (p) => {
    setLocal(p.id);
    setter({ time: p.time, detail: p.detail, standName: standName(p.stand_id), stand_id: p.id });
  };
  const choosePick = choose(setBoardingInfromation, setPick);
  const chooseDrop = choose(setDroppingInformation, setDrop);

  // Pre-select the first point of each list once they load (and again when stand names arrive).
  useEffect(() => {
    if (boarding.length && (pick === null || !boarding.some((p) => p.id === pick))) choosePick(boarding[0]);
    else if (boarding.length && pick !== null) choosePick(boarding.find((p) => p.id === pick));
  }, [boarding, standName]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (dropping.length && (drop === null || !dropping.some((p) => p.id === drop))) chooseDrop(dropping[0]);
    else if (dropping.length && drop !== null) chooseDrop(dropping.find((p) => p.id === drop));
  }, [dropping, standName]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="m-pts">
      <PointGroup label="Pick-up" points={boarding} chosen={pick} onChoose={choosePick} standName={standName} />
      <PointGroup label="Drop-off" points={dropping} chosen={drop} onChoose={chooseDrop} standName={standName} />
    </div>
  );
};

export default BoardingAndDropping;
