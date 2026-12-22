import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

/*
 * Bus + Car (like Flight + Hotel): the bus results also show the cars waiting in the destination city
 * for the trip's dates, with the price for those days and the bus + car total.
 * The search form saves the bundle in localStorage "busCar" when the traveller presses "Bus + Car".
 */

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const short = (n = "") => String(n).split(",")[0];
// "2026-12-9" or "2026-12-09" → "2026-12-09" (null if not a date)
const norm = (v) => {
  const m = String(v || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : null;
};
const money = (v) => `$${Number(v || 0).toFixed(Number(v) % 1 ? 2 : 0)}`;

export const readBusCar = () => {
  try {
    return JSON.parse(localStorage.getItem("busCar") || "null");
  } catch (e) {
    return null;
  }
};

/** The car added to this bus trip (paid with the bus at checkout), or null. */
export const chosenCar = () => readBusCar()?.car || null;

export const setChosenCar = (car) => {
  const b = readBusCar();
  if (!b) return;
  if (car) b.car = car;
  else delete b.car;
  localStorage.setItem("busCar", JSON.stringify(b));
  window.dispatchEvent(new Event("buscar"));
};

/** Checkout: the car's refundable deposit, highlighted so it is no surprise at pick-up. */
export const DepositNotice = ({ car: given, compact = false }) => {
  const [car, setCar] = useState(() => given || chosenCar());
  useEffect(() => {
    if (given) return undefined;
    const on = () => setCar(chosenCar());
    window.addEventListener("buscar", on);
    return () => window.removeEventListener("buscar", on);
  }, [given]);
  const dep = Number(car?.deposit || 0);
  if (!car || dep <= 0) return null;
  return (
    <div role="note" style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: compact ? "10px 0 0" : "0 0 16px", padding: compact ? "10px 12px" : "14px 16px", borderRadius: 12, background: "#fffbeb", border: "2px solid #f59e0b", color: "#78350f", fontSize: compact ? 13 : 14.5, lineHeight: 1.45 }}>
      <span aria-hidden="true" style={{ fontSize: compact ? 18 : 22, lineHeight: 1 }}>🔑</span>
      <span style={{ fontWeight: 500 }}>
        <b style={{ display: "block", fontWeight: 800, fontSize: compact ? 14 : 16, color: "#92400e" }}>{money(dep)} refundable deposit at car pick-up</b>
        Not paid to Bus263 and not part of today&apos;s payment. You pay it directly to {car.company || "the car company"} when you collect the {car.name || "car"} in {car.city || "town"}, and get it back when the car is returned undamaged.
      </span>
    </div>
  );
};

const firm = (c) => Number(c.quote?.total) > 0 && !(c.quote?.lines || []).some((l) => l.on_request);

const BusCarBundle = ({ buses }) => {
  const bundle = useMemo(readBusCar, [buses]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState(() => chosenCar()?.car_id || null);
  const [cars, setCars] = useState(null);
  const [search, setSearch] = useState(null);

  // car from the afternoon you arrive until the morning of the return bus (or 3 days for one-way trips)
  const period = useMemo(() => {
    const day = norm(bundle?.date);
    if (!bundle?.dest || !day) return null;
    const start = new Date(`${day}T14:00`);
    const back = norm(bundle.returnDate);
    let end = back ? new Date(`${back}T10:00`) : null;
    if (!end || end - start < 6 * 3600e3) end = new Date(start.getTime() + 3 * 864e5 - 4 * 3600e3);
    return { from: `${ymd(start)}T14:00`, to: `${ymd(end)}T${pad(end.getHours())}:00` };
  }, [bundle]);

  useEffect(() => {
    if (!period) return;
    let live = true;
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/mobility/cars?${new URLSearchParams({ pickup: bundle.dest, dropoff: bundle.dest, from: period.from, to: period.to })}`)
      .then((r) => r.json())
      .then((r) => {
        if (!live) return;
        setCars((r.data || []).filter((c) => c.available && firm(c)));
        setSearch(r.search || null);
      })
      .catch(() => live && setCars([]));
    return () => {
      live = false;
    };
  }, [bundle, period]);

  if (!bundle || !period || cars === null) return null;
  const city = short(bundle.destName || search?.pickup_name) || "your destination";
  const days = search?.days || 3;
  const carsUrl = `/cars?${new URLSearchParams({ pickup: bundle.dest, dropoff: bundle.dest, from: period.from, to: period.to, chauffeur: 0 })}`;
  const fares = (buses || []).map((b) => Number(b.adult_fair)).filter((n) => n > 0);
  const busFrom = fares.length ? Math.min(...fares) * (norm(bundle.returnDate) ? 2 : 1) : null;

  const close = () => {
    localStorage.removeItem("busCar");
    window.dispatchEvent(new Event("buscar"));
    setCars(null);
  };
  const choose = (c) => {
    if (picked === c.id) {
      setPicked(null);
      setChosenCar(null);
      return;
    }
    setPicked(c.id);
    setChosenCar({
      car_id: c.id, name: c.name, company: c.company, category: c.category, image: c.image || null, total: Number(c.quote.total), deposit: Number(c.quote?.deposit || c.deposit || 0), days,
      pickup: Number(bundle.dest), dropoff: Number(bundle.dest), from: period.from, to: period.to, chauffeur: 0, city,
    });
  };
  const steps = [["Add a car", !!picked], ["Choose your bus", false], ["Pay once", false]];

  return (
    <section className="m-buscar" aria-label={`Bus and car hire in ${city}`}>
      <style>{`
        .m-buscar{max-width:1180px;margin:18px auto 6px;padding:18px 20px;border:1px solid #e2e8f0;border-radius:18px;background:#fff;box-shadow:0 6px 24px rgba(15,23,42,.06)}
        .m-buscar__head{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
        .m-buscar__kicker{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#e60505}
        .m-buscar h3{margin:2px 0 2px;font-size:20px;color:#0f172a}
        .m-buscar p{margin:0;color:#64748b;font-size:14px}
        .m-buscar__x{border:0;background:none;color:#64748b;font-size:14px;cursor:pointer}
        .m-buscar__list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px}
        .m-buscar__car{display:flex;flex-direction:column;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;text-decoration:none;color:#0f172a;transition:box-shadow .15s}
        .m-buscar__car:hover{box-shadow:0 6px 18px rgba(15,23,42,.12)}
        .m-buscar__car img{width:100%;aspect-ratio:16/10;height:auto;object-fit:contain;background:#f8fafc}
        .m-buscar__car > div{padding:10px 12px}
        .m-buscar__car b{display:block;font-size:15px}
        .m-buscar__car small{display:block;color:#64748b;font-size:12.5px}
        .m-buscar__price{margin-top:6px;font-size:16px;font-weight:800}
        .m-buscar__price span{font-size:12.5px;font-weight:600;color:#64748b}
        .m-buscar__total{margin-top:4px;font-size:13px;color:#15803d;font-weight:700}
        .m-buscar__car{cursor:pointer;text-align:left;background:#fff;padding:0;font:inherit}
        .m-buscar__car.is-on{border-color:#15803d;box-shadow:0 0 0 2px #15803d inset}
        .m-buscar__add{margin-top:8px;display:inline-block;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:800;background:#0f172a;color:#fff}
        .m-buscar__car.is-on .m-buscar__add{background:#15803d}
        .m-buscar__steps{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
        .m-buscar__steps span{font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:#f1f5f9;color:#64748b}
        .m-buscar__steps span.on{background:#dcfce7;color:#15803d}
        .m-buscar__note{margin-top:12px;padding:10px 12px;border-radius:12px;background:#f0fdf4;color:#166534;font-size:14px;font-weight:600}

        @media (max-width:640px){
          .m-buscar{margin:12px 10px 4px;padding:14px}
          .m-buscar h3{font-size:18px}
          .m-buscar__list{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;margin:12px -14px 0;padding:0 14px 4px;-webkit-overflow-scrolling:touch}
          .m-buscar__car{flex:0 0 68%;scroll-snap-align:start}
          .m-buscar__car img{height:auto}
          .m-buscar__price{font-size:15px}
        }
        .m-buscar__more{display:inline-block;margin-top:12px;font-weight:700;color:#e60505;text-decoration:none}
      `}</style>
      <div className="m-buscar__head">
        <div>
          <span className="m-buscar__kicker">Bus + Car</span>
          <h3>Your car in {city}</h3>
          <p>
            Ready when your bus arrives: {days} day{days === 1 ? "" : "s"}, {new Date(period.from).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} to{" "}
            {new Date(period.to).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}. Add a car, choose your bus, and pay for both at once.
          </p>
          <div className="m-buscar__steps">
            {steps.map(([t, on], i) => (
              <span key={t} className={on ? "on" : ""}>
                {i + 1}. {t} {on ? "✓" : ""}
              </span>
            ))}
          </div>
        </div>
        <button type="button" className="m-buscar__x" onClick={close}>
          Bus only ✕
        </button>
      </div>
      {cars.length === 0 ? (
        <p style={{ marginTop: 12 }}>
          No cars free in {city} for these dates yet. <Link to={carsUrl}>Try other dates</Link>
        </p>
      ) : (
        <>
          <div className="m-buscar__list">
            {cars.slice(0, 4).map((c) => {
              const on = picked === c.id;
              return (
                <button key={c.id} type="button" className={`m-buscar__car${on ? " is-on" : ""}`} onClick={() => choose(c)} aria-pressed={on}>
                  {c.image ? <img src={c.image} alt={c.name} loading="lazy" /> : null}
                  <div>
                    <b>{c.name}</b>
                    <small>
                      {c.company} · {c.category} · {c.seats} seats
                    </small>
                    <div className="m-buscar__price">
                      {money(c.quote?.total)}{" "}
                      <span>
                        for {days} day{days === 1 ? "" : "s"}
                      </span>
                    </div>
                    {busFrom !== null && <div className="m-buscar__total">Bus + car from {money(busFrom + Number(c.quote?.total || 0))}</div>}
                    {Number(c.quote?.deposit || c.deposit) > 0 && <small>+ {money(c.quote?.deposit || c.deposit)} refundable deposit, paid to the car company at pick-up</small>}
                    <span className="m-buscar__add">{on ? "✓ Added to your trip" : "Add to trip"}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {picked && (
            <div className="m-buscar__note">
              Car added. Now choose your bus below: the car is paid together with your ticket in one payment.
            </div>
          )}
          <Link className="m-buscar__more" to={carsUrl} target="_blank" rel="noopener noreferrer">
            See all {cars.length} cars in {city} →
          </Link>
        </>
      )}
    </section>
  );
};

export default BusCarBundle;
