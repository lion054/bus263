import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CITY_COORDS, cityKey } from "../../lib/places";
import touchFriendly from "../../lib/mapGestures";

// OpenStreetMap: no key needed. Data © OpenStreetMap contributors.
const TILES = process.env.REACT_APP_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const PHOTON = process.env.REACT_APP_PHOTON_URL || "https://photon.komoot.io/api/";

// Airports served by transfers, and a few landmarks city passes cover.
const AIRPORTS = {
  harare: { at: [-17.9318, 31.0928], name: "Harare Airport (HRE)" },
  bulawayo: { at: [-20.0174, 28.6179], name: "Bulawayo Airport (BUQ)" },
  "victoria falls": { at: [-18.0959, 25.839], name: "Victoria Falls Airport (VFA)" },
};
const SIGHTS = {
  "victoria falls": [
    { at: [-17.9243, 25.8572], name: "The Falls" },
    { at: [-17.8885, 25.8495], name: "Zambezi lodges" },
  ],
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pin = (cls, html) => L.divIcon({ className: "", html: `<div class="pm-pin ${cls}">${html}</div>`, iconSize: null });

/** Suburb / place name → [lat, lon] near the city (Photon, OSM data), cached on the device. */
const GEO = "bus:geo";
const geoCache = (() => {
  try {
    return JSON.parse(localStorage.getItem(GEO) || "{}");
  } catch (e) {
    return {};
  }
})();
async function locate(place, near) {
  if (/^(town|cbd|city centre|city center)\b/i.test(place.trim())) return near;
  const k = `${place}|${near.join(",")}`.toLowerCase();
  if (geoCache[k] !== undefined) return geoCache[k];
  try {
    const r = await fetch(`${PHOTON}?q=${encodeURIComponent(place)}&limit=1&lat=${near[0]}&lon=${near[1]}&lang=en`);
    const f = (await r.json()).features?.[0];
    const at = f ? [f.geometry.coordinates[1], f.geometry.coordinates[0]] : null;
    // only accept points within ~40 km of the city
    geoCache[k] = at && Math.abs(at[0] - near[0]) < 0.4 && Math.abs(at[1] - near[1]) < 0.4 ? at : null;
    try {
      localStorage.setItem(GEO, JSON.stringify(geoCache));
    } catch (e) {}
    return geoCache[k];
  } catch (e) {
    return null;
  }
}

/**
 * cities: [{id, name, count}] · city: selected {id, name} or null
 * passes: passes in the selected city · routes: requested routes there
 */
const PassMap = ({ cities, city, passes, routes, kombi = [], onPick }) => {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    if (!box.current || map.current) return;
    map.current = L.map(box.current, { zoomControl: false, scrollWheelZoom: false });
    touchFriendly(map.current);
    L.control.zoom({ position: L.Browser.mobile ? "topright" : "bottomright" }).addTo(map.current);
    L.tileLayer(TILES, { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("click", () => map.current.scrollWheelZoom.enable());
    map.current.on("mouseout", () => map.current.scrollWheelZoom.disable());
    map.current.setView([-19.0, 29.8], 6);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let live = true;
    const g = layer.current;
    g.clearLayers();

    // Country view: every city that sells passes.
    if (!city) {
      const pts = [];
      cities.forEach((c) => {
        const at = CITY_COORDS[cityKey(c.name)];
        if (!at) return;
        pts.push(at);
        L.marker(at, { icon: pin("pm-city", `<b>${esc(c.name.split(",")[0])}</b><small>${c.count} pass${c.count === 1 ? "" : "es"}</small>`), title: c.name })
          .on("click", () => onPick(c))
          .addTo(g);
      });
      if (pts.length > 1) m.flyToBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 7, duration: 0.5 });
      return;
    }

    const key = cityKey(city.name);
    const centre = CITY_COORDS[key];
    if (!centre) return;
    const all = [centre];

    // City pass area
    if (passes.some((p) => p.period === "Daily" || p.period === "Weekly" || p.period === "Monthly")) {
      L.circle(centre, { radius: 6000, color: "#e60505", weight: 1.5, fillColor: "#e60505", fillOpacity: 0.07, dashArray: "4 6" }).addTo(g);
    }
    L.marker(centre, { icon: pin("pm-centre", `<b>${esc(city.name.split(",")[0])}</b><small>Town centre</small>`) }).addTo(g);
    (SIGHTS[key] || []).forEach((s) => {
      all.push(s.at);
      L.marker(s.at, { icon: pin("pm-sight", esc(s.name)) }).addTo(g);
    });

    // Airport transfers
    const airport = AIRPORTS[key];
    if (airport && passes.some((p) => p.period === "Transfer")) {
      all.push(airport.at);
      L.polyline([airport.at, centre], { color: "#0f172a", weight: 3, opacity: 0.7, dashArray: "2 8", lineCap: "round" }).addTo(g);
      L.marker(airport.at, { icon: pin("pm-air", `✈ ${esc(airport.name)}`) })
        .on("click", () => document.getElementById("transfers")?.scrollIntoView({ behavior: "smooth" }))
        .addTo(g);
    }
    m.flyToBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 12, duration: 0.5 });

    // Commute passes (solid) and requested routes (dashed): place names located with OSM.
    const lines = [
      ...passes.filter((p) => p.period === "Commute").map((p) => ({ from: p.from, to: p.to, live: true, id: `pass-${p.id}` })),
      ...routes.map((r) => ({ from: r.from, to: r.to, live: false, id: "commute" })),
      ...kombi.map((r) => ({ from: r.from, to: r.to, live: true, id: "route" })),
    ].slice(0, 24);
    (async () => {
      for (const l of lines) {
        const [a, b] = await Promise.all([locate(`${l.from}, ${city.name}`, centre), locate(`${l.to}, ${city.name}`, centre)]);
        if (!live || !a || !b) continue;
        L.polyline([a, b], { color: "#fff", weight: 8, opacity: 0.9, lineCap: "round" }).addTo(g);
        L.polyline([a, b], { color: l.live ? "#e60505" : "#f59e0b", weight: 4, dashArray: l.live ? null : "6 8", lineCap: "round" })
          .bindTooltip(`${esc(l.from)} → ${esc(l.to)}${l.live ? "" : " · requested"}`, { sticky: true })
          .on("click", () => document.getElementById(l.id)?.scrollIntoView({ behavior: "smooth", block: "center" }))
          .addTo(g);
        [a, b].forEach((p) => L.circleMarker(p, { radius: 5, color: "#fff", weight: 2, fillColor: l.live ? "#e60505" : "#f59e0b", fillOpacity: 1 }).addTo(g));
      }
    })();
    return () => {
      live = false;
    };
  }, [cities, city, passes, routes, kombi, onPick]);

  return (
    <div className="pm">
      <div ref={box} className="pm__map" aria-label={city ? `Map of passes in ${city.name}` : "Map of cities with passes"} />
      <div className="pm__legend" aria-hidden="true">
        {city ? (
          <>
            {passes.some((p) => ["Daily", "Weekly", "Monthly"].includes(p.period)) && (
              <span>
                <i className="pm-k pm-k--area" /> City pass area
              </span>
            )}
            {AIRPORTS[cityKey(city.name)] && passes.some((p) => p.period === "Transfer") && (
              <span>
                <i className="pm-k pm-k--air" /> Airport transfer
              </span>
            )}
            {(kombi.length > 0 || passes.some((p) => p.period === "Commute")) && (
              <span>
                <i className="pm-k pm-k--live" /> {kombi.length ? "Kombi route" : "Commute route"}
              </span>
            )}
            {routes.length > 0 && (
              <span>
                <i className="pm-k pm-k--req" /> Requested route
              </span>
            )}
          </>
        ) : (
          <span>Tap a city to see its passes</span>
        )}
      </div>
    </div>
  );
};

export default PassMap;
