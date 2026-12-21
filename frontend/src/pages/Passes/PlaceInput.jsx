import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../components/Ui/Icon";
import { searchPlaces } from "../../lib/mobility";

// OpenStreetMap place search through our backend (Photon, Nominatim fallback, cached). Data © OpenStreetMap contributors.
const memo = new Map();
async function searchOsm(q, near) {
  const k = `${q}|${near}`.toLowerCase();
  if (!memo.has(k)) {
    const r = await searchPlaces(q, near);
    memo.set(k, Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : []);
  }
  return memo.get(k);
}
let seq = 0;

/**
 * Text field with place suggestions: the city's known places first (shown on focus),
 * then OpenStreetMap matches near the city as you type. Free text is still allowed.
 */
const PlaceInput = ({ value, onChange, placeholder, icon, label, places = [], near, exclude }) => {
  const id = useRef(`pi-${++seq}`).current;
  const [open, setOpen] = useState(false);
  const [osm, setOsm] = useState([]);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(-1);
  const box = useRef(null);
  const q = value.trim().toLowerCase();

  const local = useMemo(() => {
    const list = places.filter((p) => p.toLowerCase() !== (exclude || "").toLowerCase());
    if (!q) return list.slice(0, 10);
    return list.filter((p) => p.toLowerCase().includes(q) && p.toLowerCase() !== q).slice(0, 6);
  }, [places, q, exclude]);

  useEffect(() => {
    if (!open || !near || q.length < 3) {
      setOsm([]);
      return undefined;
    }
    let live = true;
    setBusy(true);
    const t = setTimeout(() => {
      searchOsm(q, near)
        .then((r) => live && setOsm(r.filter((x) => !places.some((p) => p.toLowerCase() === x.name.toLowerCase()) && x.name.toLowerCase() !== q)))
        .catch(() => live && setOsm([]))
        .finally(() => live && setBusy(false));
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, near, open, places]);

  useEffect(() => {
    const off = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, []);

  const items = [...local.map((name) => ({ name, mine: true })), ...osm];
  useEffect(() => setHi(-1), [q, open]);

  const pick = (it) => {
    onChange(it.name);
    setOpen(false);
  };
  const onKey = (e) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) return setOpen(true);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHi((h) => Math.min(items.length - 1, h + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(-1, h - 1));
    } else if (e.key === "Enter" && open && hi >= 0 && items[hi]) {
      e.preventDefault();
      pick(items[hi]);
    } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
  };

  const show = open && (items.length > 0 || busy);
  return (
    <div className="m-rs__f pi" ref={box}>
      <Icon name={icon} />
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-l`}
        aria-autocomplete="list"
      />
      {show && (
        <ul className="pi__list" id={`${id}-l`} role="listbox">
          {local.length > 0 && <li className="pi__head">{q ? "Places we know" : "Popular places"}</li>}
          {items.map((it, i) => (
            <li
              key={`${it.name}|${it.where || ""}|${i}`}
              role="option"
              aria-selected={i === hi}
              className={`pi__opt${i === hi ? " is-hi" : ""}`}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(it);
              }}
              onMouseEnter={() => setHi(i)}
            >
              <Icon name={it.mine ? (/^town$/i.test(it.name) ? "flag" : "home") : "search"} />
              <span>
                <b>{it.name}</b>
                {!it.mine && <small>{[it.where, it.kind].filter(Boolean).join(" · ")}</small>}
              </span>
            </li>
          ))}
          {busy && osm.length === 0 && <li className="pi__note">Searching the map…</li>}
          {osm.length > 0 && <li className="pi__note">Map data © OpenStreetMap</li>}
        </ul>
      )}
    </div>
  );
};

export default PlaceInput;
