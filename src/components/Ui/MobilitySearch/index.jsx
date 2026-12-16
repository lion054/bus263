import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { useHistory } from "react-router-dom";
import { toast } from "react-toastify";
import { addDays, atHour, cachedMobilityConfig, flightUrl, localDateTime, mobilityConfig, ymd } from "../../../lib/mobility";
import Icon from "../Icon";
import PlaceSelect from "../PlaceSelect";

const Stepper = ({ value, set, min = 1, max = 9, unit }) => (
  <div className="m-stepper">
    <button type="button" aria-label={`Fewer ${unit}s`} onClick={() => set(Math.max(min, value - 1))} data-haptic="selection">
      <Icon name="minus" />
    </button>
    <b>
      {value} {unit}
      {value > 1 ? "s" : ""}
    </b>
    <button type="button" aria-label={`More ${unit}s`} onClick={() => set(Math.min(max, value + 1))} data-haptic="selection">
      <Icon name="plus" />
    </button>
  </div>
);

const Field = ({ label, children, className = "" }) => (
  <div className={`m-field ${className}`}>
    <span className="m-field__label">{label}</span>
    {children}
  </div>
);

/**
 * Search fields for the Flights / Trains / Cars / Passes tabs. The parent form calls submit() through the ref.
 */
const MobilitySearch = forwardRef(({ mode, locations }, ref) => {
  const history = useHistory();
  const [cfg, setCfg] = useState(() => cachedMobilityConfig() || null);
  useEffect(() => {
    mobilityConfig().then(setCfg).catch(() => {});
  }, []);

  const all = useMemo(
    () => (Array.isArray(locations) ? locations : []).map((l) => ({ value: l.name, label: l.name, id: String(l.id) })),
    [locations]
  );
  const only = (ids) => (ids?.length ? all.filter((o) => ids.map(String).includes(o.id)) : all);
  const airports = useMemo(() => {
    const iata = Object.fromEntries((cfg?.airports || []).map((a) => [String(a.id), a.iata]));
    return all.filter((o) => iata[o.id]).map((o) => ({ ...o, iata: iata[o.id], label: o.label }));
  }, [all, cfg]);

  const today = new Date();
  // flights
  const [fTrip, setFTrip] = useState("round");
  const [fFrom, setFFrom] = useState(null);
  const [fTo, setFTo] = useState(null);
  const [fDep, setFDep] = useState(ymd(addDays(today, 7)));
  const [fRet, setFRet] = useState(ymd(addDays(today, 14)));
  const [fPax, setFPax] = useState(1);
  // trains
  const [tFrom, setTFrom] = useState(null);
  const [tTo, setTTo] = useState(null);
  const [tDate, setTDate] = useState(ymd(addDays(today, 1)));
  const [tPax, setTPax] = useState(1);
  // cars
  const [cPick, setCPick] = useState(null);
  const [cDrop, setCDrop] = useState(null);
  const [cSame, setCSame] = useState(true);
  const [cFrom, setCFrom] = useState(localDateTime(atHour(addDays(today, 1), 10)));
  const [cTo, setCTo] = useState(localDateTime(atHour(addDays(today, 4), 10)));
  const [cChauffeur, setCChauffeur] = useState(false);
  // passes
  const [pCity, setPCity] = useState(null);
  const [pPeriod, setPPeriod] = useState("");

  const swap = (a, b, setA, setB) => {
    setA(b);
    setB(a);
  };

  useImperativeHandle(ref, () => ({
    submit() {
      if (mode === "flight") {
        if (!fFrom || !fTo) return toast.error("Choose where you fly from and to");
        if (fFrom.id === fTo.id) return toast.error("Choose two different airports");
        if (fTrip === "round" && fRet < fDep) return toast.error("Return must be after departure");
        const url = flightUrl({ from: fFrom.iata, to: fTo.iata, depart: fDep, ret: fTrip === "round" ? fRet : null, adults: fPax });
        window.open(url, "_blank", "noopener");
        return;
      }
      if (mode === "train") {
        if (!tFrom || !tTo) return toast.error("Choose your stations");
        history.push(`/trains?${new URLSearchParams({ from: tFrom.id, to: tTo.id, date: tDate, pax: tPax })}`);
        return;
      }
      if (mode === "car") {
        if (!cPick) return toast.error("Choose a pick-up location");
        if (!cSame && !cDrop) return toast.error("Choose a drop-off location");
        if (new Date(cTo) <= new Date(cFrom)) return toast.error("Drop-off must be after pick-up");
        history.push(`/cars?${new URLSearchParams({ pickup: cPick.id, dropoff: cSame ? cPick.id : cDrop.id, from: cFrom, to: cTo, chauffeur: cChauffeur ? 1 : 0 })}`);
        return;
      }
      if (mode === "pass") {
        if (!pCity) return toast.error("Choose your city");
        history.push(`/passes?${new URLSearchParams({ city: pCity.id, ...(pPeriod ? { period: pPeriod } : {}) })}`);
      }
    },
  }));

  const swapBtn = (onClick) => (
    <button type="button" className="m-search__swap" onClick={onClick} aria-label="Swap" data-haptic="selection">
      <Icon name="swap" />
    </button>
  );

  if (mode === "flight") {
    return (
      <>
        <div className="m-search__opts">
          {[
            ["round", "Round-trip"],
            ["one", "One-way"],
          ].map(([id, label]) => (
            <label key={id} className="m-opt">
              <input type="radio" name="fTrip" checked={fTrip === id} onChange={() => setFTrip(id)} /> {label}
            </label>
          ))}
          <span className="m-search__hint">Fares compared across airlines by {cfg?.flights_partner?.name || "our partner"}</span>
        </div>
        <div className="m-search__grid m-search__grid--flight">
          <Field label="Leaving from">
            <PlaceSelect options={airports} value={fFrom} onChange={setFFrom} placeholder="City or airport" />
          </Field>
          <div className="m-field m-field--to">
            {swapBtn(() => swap(fFrom, fTo, setFFrom, setFTo))}
            <span className="m-field__label">Going to</span>
            <PlaceSelect options={airports} value={fTo} onChange={setFTo} placeholder="City or airport" />
          </div>
          <div className="m-field m-field--dates">
            <div>
              <span className="m-field__label">Depart</span>
              <input className="m-input" type="date" value={fDep} min={ymd(today)} onChange={(e) => setFDep(e.target.value)} />
            </div>
            {fTrip === "round" && (
              <div>
                <span className="m-field__label">Return</span>
                <input className="m-input" type="date" value={fRet} min={fDep} onChange={(e) => setFRet(e.target.value)} />
              </div>
            )}
          </div>
          <div className="m-field">
            <span className="m-field__label">Travellers</span>
            <Stepper value={fPax} set={setFPax} unit="adult" />
          </div>
        </div>
      </>
    );
  }

  if (mode === "train") {
    const opts = only(cfg?.train_locations);
    return (
      <>
        <div className="m-search__opts">
          <span className="m-search__hint">NRZ night trains and Shosholoza Meyl · economy and sleeper</span>
        </div>
        <div className="m-search__grid m-search__grid--train">
          <Field label="From station">
            <PlaceSelect options={opts} value={tFrom} onChange={setTFrom} placeholder="City" />
          </Field>
          <div className="m-field m-field--to">
            {swapBtn(() => swap(tFrom, tTo, setTFrom, setTTo))}
            <span className="m-field__label">To station</span>
            <PlaceSelect options={opts} value={tTo} onChange={setTTo} placeholder="City" />
          </div>
          <Field label="Travel date">
            <input className="m-input" type="date" value={tDate} min={ymd(today)} onChange={(e) => setTDate(e.target.value)} />
          </Field>
          <div className="m-field">
            <span className="m-field__label">Passengers</span>
            <Stepper value={tPax} set={setTPax} unit="passenger" />
          </div>
        </div>
      </>
    );
  }

  if (mode === "car") {
    const opts = only(cfg?.car_locations);
    return (
      <>
        <div className="m-search__opts">
          <label className="m-opt">
            <input type="checkbox" checked={cSame} onChange={(e) => setCSame(e.target.checked)} /> Return to same location
          </label>
          <span className="m-search__sep" />
          <label className="m-opt m-opt--switch">
            <input type="checkbox" role="switch" checked={cChauffeur} onChange={(e) => setCChauffeur(e.target.checked)} /> With chauffeur
          </label>
        </div>
        <div className={`m-search__grid ${cSame ? "m-search__grid--car" : "m-search__grid--car2"}`}>
          <Field label="Pick-up location">
            <PlaceSelect options={opts} value={cPick} onChange={setCPick} placeholder="City or airport" />
          </Field>
          {!cSame && (
            <Field label="Drop-off location">
              <PlaceSelect options={opts} value={cDrop} onChange={setCDrop} placeholder="City or airport" />
            </Field>
          )}
          <div className="m-field m-field--dates">
            <div>
              <span className="m-field__label">Pick-up</span>
              <input
                className="m-input"
                type="datetime-local"
                value={cFrom}
                min={localDateTime(today)}
                step="1800"
                onChange={(e) => {
                  setCFrom(e.target.value);
                  if (new Date(cTo) <= new Date(e.target.value)) setCTo(localDateTime(addDays(new Date(e.target.value), 1)));
                }}
              />
            </div>
            <div>
              <span className="m-field__label">Drop-off</span>
              <input className="m-input" type="datetime-local" value={cTo} min={cFrom} step="1800" onChange={(e) => setCTo(e.target.value)} />
            </div>
          </div>
        </div>
      </>
    );
  }

  // passes
  const opts = only(cfg?.pass_locations);
  return (
    <>
      <div className="m-search__opts">
        {[
          ["", "All passes"],
          ["Monthly", "Monthly"],
          ["Weekly", "Weekly"],
        ].map(([id, label]) => (
          <label key={label} className="m-opt">
            <input type="radio" name="pPeriod" checked={pPeriod === id} onChange={() => setPPeriod(id)} /> {label}
          </label>
        ))}
        <span className="m-search__hint">Unlimited rides on city commuter buses</span>
      </div>
      <div className="m-search__grid m-search__grid--pass">
        <Field label="Your city">
          <PlaceSelect options={opts} value={pCity} onChange={setPCity} placeholder="Harare, Bulawayo…" />
        </Field>
      </div>
    </>
  );
});

export default MobilitySearch;
