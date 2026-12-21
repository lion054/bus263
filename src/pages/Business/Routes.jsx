import { useMemo, useState } from "react";
import Icon from "../../components/Ui/Icon";
import { haptic } from "../../lib/haptics";
import { addMin, biz, DAYS, daysText, hm, usd } from "../../lib/business";
import { Drawer, Empty, Field, Toggle } from "./ui";

const MIN_FARE = 2;
const legFare = (full, a, b, total) => (total > 0 ? Math.max(MIN_FARE, Math.round(((full * (b - a)) / total) * 2) / 2) : full);

const blankRoute = (vehicles) => ({
  stops: [
    { location_id: "", offset_min: 0, point: "" },
    { location_id: "", offset_min: 240, point: "" },
  ],
  fare: "",
  fares: {},
  luggage_kg: 20,
  departures: [{ time: "07:00", days: [1, 2, 3, 4, 5, 6, 7], vehicle_id: vehicles[0]?.id || "", status: "live" }],
});

/** Minutes typed as "2:30", "2h30", "150" → 150 */
const parseDur = (v) => {
  const s = String(v).trim();
  const m = s.match(/^(\d+)\s*[:h]\s*(\d{1,2})?/i);
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  return Number(s) || 0;
};
const fmtDur = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

const DurInput = ({ value, onChange, disabled }) => {
  const [txt, setTxt] = useState(fmtDur(value));
  const [focus, setFocus] = useState(false);
  return (
    <input
      className="b-dur"
      disabled={disabled}
      value={focus ? txt : fmtDur(value)}
      onFocus={() => {
        setTxt(fmtDur(value));
        setFocus(true);
      }}
      onChange={(e) => {
        setTxt(e.target.value);
        onChange(parseDur(e.target.value));
      }}
      onBlur={() => setFocus(false)}
      inputMode="numeric"
      aria-label="Hours after departure"
    />
  );
};

const RouteEditor = ({ me, route, onClose, onSaved }) => {
  const [r, setR] = useState(route);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [showFares, setShowFares] = useState(false);
  const names = useMemo(() => Object.fromEntries(me.locations.map((l) => [String(l.id), l.name])), [me.locations]);
  const set = (patch) => setR((x) => ({ ...x, ...patch }));
  const setStop = (i, patch) => set({ stops: r.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const addStop = () => {
    const last = r.stops[r.stops.length - 1];
    const prev = r.stops[r.stops.length - 2];
    const mid = Math.round((prev.offset_min + last.offset_min) / 2);
    set({ stops: [...r.stops.slice(0, -1), { location_id: "", offset_min: mid, point: "" }, last] });
  };
  const removeStop = (i) => set({ stops: r.stops.filter((_, j) => j !== i) });
  const move = (i, d) => {
    const s = [...r.stops];
    const j = i + d;
    if (j <= 0 || j >= s.length - 1 || i === 0 || i === s.length - 1) return;
    const off = [s[i].offset_min, s[j].offset_min];
    [s[i], s[j]] = [s[j], s[i]];
    s[i] = { ...s[i], offset_min: off[0] };
    s[j] = { ...s[j], offset_min: off[1] };
    set({ stops: s });
  };
  const setDep = (i, patch) => set({ departures: r.departures.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  const addDep = () => {
    const last = r.departures[r.departures.length - 1];
    set({ departures: [...r.departures, { time: last ? addMin(last.time, 120) : "07:00", days: last ? last.days : [1, 2, 3, 4, 5, 6, 7], vehicle_id: me.vehicles[0]?.id || "", status: "live" }] });
  };

  const total = r.stops[r.stops.length - 1].offset_min;
  const full = Number(r.fare) || 0;
  const legs = [];
  const valid = r.stops.filter((s) => s.location_id);
  for (let a = 0; a < r.stops.length; a++)
    for (let b = a + 1; b < r.stops.length; b++) {
      const A = r.stops[a];
      const B = r.stops[b];
      if (!A.location_id || !B.location_id) continue;
      const k = `${A.location_id}-${B.location_id}`;
      const isFull = a === 0 && b === r.stops.length - 1;
      const auto = isFull ? full : legFare(full, A.offset_min, B.offset_min, total);
      legs.push({ k, from: names[A.location_id], to: names[B.location_id], auto, typed: isFull ? null : r.fares[k], isFull });
    }

  const save = async () => {
    setBusy(true);
    setErrors({});
    try {
      const fares = {};
      legs.forEach((l) => {
        if (!l.isFull && l.typed !== undefined && l.typed !== "" && Number(l.typed) !== l.auto) fares[l.k] = Number(l.typed);
      });
      await biz.saveRoute({
        old_key: route.key,
        stops: r.stops.map((s) => ({ location_id: Number(s.location_id), offset_min: s.offset_min, point: s.point })),
        fare: full,
        fares,
        luggage_kg: Number(r.luggage_kg) || 0,
        departures: r.departures.map((d) => ({ ...d, vehicle_id: Number(d.vehicle_id) })),
      });
      haptic("success");
      onSaved();
    } catch (e) {
      haptic("error");
      setErrors({ ...e.errors, _: e.message });
    } finally {
      setBusy(false);
    }
  };

  const used = new Set(r.stops.map((s) => String(s.location_id)));
  const title = valid.length >= 2 ? `${names[r.stops[0].location_id] || "…"} → ${names[r.stops[r.stops.length - 1].location_id] || "…"}` : route.key ? "Edit route" : "New route";

  return (
    <Drawer
      open
      wide
      onClose={onClose}
      title={title}
      sub={total ? `${hm(total)} end to end · ${r.stops.length} stops` : "Stops, fares and departure times"}
      foot={
        <div className="b-foot">
          {errors._ && <span className="b-foot__err">{errors._}</span>}
          <button className="m-btn m-btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="m-btn" onClick={save} disabled={busy}>
            {busy ? "Saving…" : route.key ? "Save changes" : "Create route"}
          </button>
        </div>
      }
    >
      <section className="b-sec">
        <h3>Stops</h3>
        <p className="b-muted">In travel order. The time is how long after leaving the first stop the bus gets there (hours:minutes).</p>
        {errors.stops && <div className="b-alert">{errors.stops}</div>}
        <ol className="b-stops">
          {r.stops.map((s, i) => {
            const first = i === 0;
            const last = i === r.stops.length - 1;
            return (
              <li key={i} className={first ? "is-first" : last ? "is-last" : ""}>
                <span className="b-stops__dot" />
                <div className="b-stops__row">
                  <select value={s.location_id} onChange={(e) => setStop(i, { location_id: e.target.value })} aria-label={`Stop ${i + 1}`}>
                    <option value="">{first ? "Leaves from…" : last ? "Final stop…" : "Town…"}</option>
                    {me.locations.map((l) => (
                      <option key={l.id} value={l.id} disabled={used.has(String(l.id)) && String(l.id) !== String(s.location_id)}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <input value={s.point} onChange={(e) => setStop(i, { point: e.target.value })} placeholder="Pick-up point, e.g. Road Port" aria-label="Pick-up point" />
                  <div className="b-stops__time">{first ? <span className="b-muted">0:00</span> : <DurInput value={s.offset_min} onChange={(v) => setStop(i, { offset_min: v })} />}</div>
                  <div className="b-stops__act">
                    {!first && !last && (
                      <>
                        <button type="button" className="b-iconbtn" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 1}>
                          ↑
                        </button>
                        <button type="button" className="b-iconbtn" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === r.stops.length - 2}>
                          ↓
                        </button>
                        <button type="button" className="b-iconbtn" onClick={() => removeStop(i)} aria-label="Remove stop">
                          ×
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <button type="button" className="b-add" onClick={addStop}>
          <Icon name="plus" /> Add a stop in between
        </button>
      </section>

      <section className="b-sec">
        <h3>Fares</h3>
        <div className="b-grid2">
          <Field label="Full-route fare (USD)" error={errors.fare}>
            <input type="number" min="1" step="0.5" value={r.fare} onChange={(e) => set({ fare: e.target.value })} placeholder="e.g. 25" />
          </Field>
          <Field label="Free luggage (kg)">
            <input type="number" min="0" value={r.luggage_kg} onChange={(e) => set({ luggage_kg: e.target.value })} />
          </Field>
        </div>
        {legs.length > 1 && full > 0 && (
          <>
            <button type="button" className="b-link b-mt" onClick={() => setShowFares(!showFares)}>
              {showFares ? "Hide" : "Check"} the {legs.length} stop-to-stop fares <Icon name={showFares ? "minus" : "plus"} />
            </button>
            {showFares && (
              <div className="b-fares">
                <p className="b-muted">Filled in by distance (travel time) and rounded to 50c. Type over any you charge differently.</p>
                {legs.map((l) => (
                  <div key={l.k} className={`b-fares__row${l.typed !== undefined && l.typed !== "" && Number(l.typed) !== l.auto ? " is-custom" : ""}`}>
                    <span>
                      {l.from} → {l.to}
                    </span>
                    {l.isFull ? (
                      <b>{usd(full)}</b>
                    ) : (
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={l.typed ?? l.auto}
                        onChange={(e) => set({ fares: { ...r.fares, [l.k]: e.target.value } })}
                        aria-label={`Fare ${l.from} to ${l.to}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="b-sec">
        <h3>Departures</h3>
        {errors.departures && <div className="b-alert">{errors.departures}</div>}
        {!me.vehicles.length && <div className="b-alert">Add a bus first (Buses) so you can choose which bus runs each departure.</div>}
        <div className="b-depedit">
          {r.departures.map((d, i) => (
            <div key={i} className={`b-depedit__row${d.status === "paused" ? " is-paused" : ""}${errors[`departures.${i}`] ? " is-bad" : ""}`}>
              <div className="b-depedit__top">
                <input type="time" value={d.time} onChange={(e) => setDep(i, { time: e.target.value })} aria-label="Departure time" />
                <span className="b-muted">arrives {addMin(d.time, total)}</span>
                <select value={d.vehicle_id} onChange={(e) => setDep(i, { vehicle_id: e.target.value })} aria-label="Bus">
                  <option value="">Choose bus…</option>
                  {me.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.reg_no} · {v.total_seat} seats
                    </option>
                  ))}
                </select>
                <Toggle on={d.status !== "paused"} onChange={(on) => setDep(i, { status: on ? "live" : "paused" })} label={d.status === "paused" ? "Paused" : "On sale"} />
                {r.departures.length > 1 && (
                  <button type="button" className="b-iconbtn" onClick={() => set({ departures: r.departures.filter((_, j) => j !== i) })} aria-label="Remove departure">
                    ×
                  </button>
                )}
              </div>
              <div className="b-days">
                {DAYS.map((n, k) => {
                  const day = k + 1;
                  const on = d.days.includes(day);
                  return (
                    <button type="button" key={n} className={on ? "is-on" : ""} aria-pressed={on} onClick={() => setDep(i, { days: on ? d.days.filter((x) => x !== day) : [...d.days, day].sort() })}>
                      {n}
                    </button>
                  );
                })}
                <span className="b-muted">{daysText(d.days)}</span>
              </div>
              {errors[`departures.${i}`] && <small className="b-err">{errors[`departures.${i}`]}</small>}
            </div>
          ))}
        </div>
        <button type="button" className="b-add" onClick={addDep}>
          <Icon name="plus" /> Add a departure time
        </button>
      </section>
    </Drawer>
  );
};

export const Routes = ({ me, reload, go }) => {
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState("");
  const open = (route) =>
    setEdit(
      route
        ? {
            key: route.key,
            stops: route.stops.map((s) => ({ location_id: String(s.location_id), offset_min: s.offset_min, point: s.point })),
            fare: route.fare,
            fares: {},
            luggage_kg: route.luggage_kg,
            departures: route.departures.map((d) => ({
              trip_id: d.trip_id,
              time: d.time,
              days: d.days,
              vehicle_id: d.vehicle_id ? String(d.vehicle_id) : "",
              status: d.status === "paused" ? "paused" : "live",
            })),
            _fares: route.fares,
          }
        : blankRoute(me.vehicles),
    );
  // keep the operator's own leg fares when editing
  const withFares = (e) => (e && e._fares ? { ...e, fares: Object.fromEntries(Object.entries(e._fares).map(([k, v]) => [k, v])) } : e);
  const remove = async (route) => {
    if (!window.confirm(`Stop selling ${route.name}? Tickets already sold stay valid.`)) return;
    await biz.removeRoute(route.key);
    reload();
  };
  const list = me.routes.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || r.stops.some((s) => s.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Routes & fares</h1>
          <p>What passengers can book. Changes show in search straight away.</p>
        </div>
        <button className="m-btn" onClick={() => (me.vehicles.length ? open(null) : go("fleet"))}>
          <Icon name="plus" /> {me.vehicles.length ? "New route" : "Add a bus first"}
        </button>
      </div>
      {me.routes.length > 4 && (
        <div className="b-search">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a route or town" />
        </div>
      )}
      {!me.routes.length && (
        <Empty
          icon="pin"
          title="No routes yet"
          action={
            <button className="m-btn" onClick={() => (me.vehicles.length ? open(null) : go("fleet"))}>
              Add your first route
            </button>
          }
        >
          A route is the towns a bus stops at, the fare, and the times it leaves.
        </Empty>
      )}
      <div className="b-routes">
        {list.map((r) => (
          <article key={r.key} className="b-route">
            <header>
              <div>
                <h3>{r.name}</h3>
                <p>
                  {r.stops.length - 2 > 0
                    ? `via ${r.stops
                        .slice(1, -1)
                        .map((s) => s.name)
                        .join(", ")}`
                    : "Direct"}{" "}
                  · {hm(r.stops[r.stops.length - 1].offset_min)}
                </p>
              </div>
              <b className="b-route__fare">{usd(r.fare)}</b>
            </header>
            <div className="b-route__deps">
              {r.departures.map((d) => (
                <span key={d.trip_id} className={`b-tag${d.status !== "live" ? " is-off" : ""}`} title={`${d.vehicle || "No bus"} · ${daysText(d.days)}`}>
                  <b>{d.time}</b> {daysText(d.days)}
                  {d.status === "paused" && " · paused"}
                </span>
              ))}
            </div>
            <footer>
              <button className="m-btn m-btn--ghost" onClick={() => open(r)}>
                Edit
              </button>
              <button className="b-link b-link--danger" onClick={() => remove(r)}>
                Stop selling
              </button>
            </footer>
          </article>
        ))}
      </div>
      {edit && (
        <RouteEditor
          me={me}
          route={withFares(edit)}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            reload();
          }}
        />
      )}
    </div>
  );
};

export const Fleet = ({ me, reload }) => {
  const [edit, setEdit] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async (remove) => {
    setBusy(true);
    setErrors({});
    try {
      await biz.saveBus(remove ? { remove: 1 } : { reg_no: edit.reg_no, fleet_id: Number(edit.fleet_id), model_no: edit.model_no }, edit.id);
      haptic("success");
      setEdit(null);
      reload();
    } catch (e) {
      setErrors({ ...e.errors, _: e.message });
    } finally {
      setBusy(false);
    }
  };
  const runs = (id) => me.routes.reduce((n, r) => n + r.departures.filter((d) => d.vehicle_id === id).length, 0);
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Buses</h1>
          <p>The seat layout decides the seat map passengers and clerks pick from.</p>
        </div>
        <button className="m-btn" onClick={() => setEdit({ reg_no: "", fleet_id: me.fleets[0]?.id || "", model_no: "" })}>
          <Icon name="plus" /> Add bus
        </button>
      </div>
      {!me.vehicles.length && (
        <Empty
          icon="bus"
          title="No buses yet"
          action={
            <button className="m-btn" onClick={() => setEdit({ reg_no: "", fleet_id: me.fleets[0]?.id || "", model_no: "" })}>
              Add your first bus
            </button>
          }
        >
          Add each bus by number plate.
        </Empty>
      )}
      <div className="b-fleet">
        {me.vehicles.map((v) => (
          <button key={v.id} className="b-bus" onClick={() => setEdit({ id: v.id, reg_no: v.reg_no, fleet_id: v.fleet_id, model_no: v.model_no || "" })}>
            <span className="b-plate">{v.reg_no}</span>
            <b>{v.bus}</b>
            <em>
              {v.total_seat} seats{v.model_no ? ` · ${v.model_no}` : ""} · {runs(v.id)} departures
            </em>
          </button>
        ))}
      </div>
      {edit && (
        <Drawer
          open
          onClose={() => setEdit(null)}
          title={edit.id ? edit.reg_no : "Add a bus"}
          foot={
            <div className="b-foot">
              {edit.id && (
                <button className="b-link b-link--danger" onClick={() => window.confirm("Remove this bus?") && save(true)} disabled={busy}>
                  Remove
                </button>
              )}
              <button className="m-btn" onClick={() => save(false)} disabled={busy}>
                {busy ? "Saving…" : "Save bus"}
              </button>
            </div>
          }
        >
          {errors._ && <div className="b-alert">{errors._}</div>}
          <div className="b-grid2">
            <Field label="Number plate" error={errors.reg_no}>
              <input value={edit.reg_no} onChange={(e) => setEdit({ ...edit, reg_no: e.target.value.toUpperCase() })} placeholder="AEZ 1234" />
            </Field>
            <Field label="Make / model" hint="Optional">
              <input value={edit.model_no} onChange={(e) => setEdit({ ...edit, model_no: e.target.value })} placeholder="Yutong ZK6122" />
            </Field>
          </div>
          <div className="b-field b-mt">
            <span>Seat layout</span>
            {errors.fleet_id && <small className="b-err">{errors.fleet_id}</small>}
            <div className="b-layouts">
              {me.fleets.map((f) => (
                <button type="button" key={f.id} className={String(edit.fleet_id) === String(f.id) ? "is-on" : ""} onClick={() => setEdit({ ...edit, fleet_id: f.id })}>
                  <b>{f.total_seat}</b>
                  <span>{f.type}</span>
                </button>
              ))}
            </div>
          </div>
        </Drawer>
      )}
    </div>
  );
};
