// Place predictions from OpenStreetMap (Photon geocoder) mapped onto the cities we serve.
// Trips are booked between *locations* (cities) from the backend, so any street, suburb,
// hotel or landmark a traveller types is resolved to the nearest served city.
//
// Photon: https://photon.komoot.io (open source, OSM data, built for search-as-you-type).
// The public instance is fair-use; for heavy production traffic self-host Photon and set
// REACT_APP_PHOTON_URL. Data © OpenStreetMap contributors (ODbL).

const PHOTON_URL = process.env.REACT_APP_PHOTON_URL || "https://photon.komoot.io/api/";
// SADC search area (minLon,minLat,maxLon,maxLat) — keeps results in southern/central Africa.
const SADC_BBOX = "11,-35,41,-4";
// Bias toward Zimbabwe (Gweru, roughly the centre of the country).
const BIAS = { lat: -19.45, lon: 29.82 };

// Coordinates for the cities seeded in the backend `locations` table.
// Keys are lower-case city names (the part before ", Country").
export const CITY_COORDS = {
  "victoria falls": [-17.9318, 25.8307],
  harare: [-17.8292, 31.0522],
  bulawayo: [-20.1325, 28.6265],
  mutare: [-18.9707, 32.6709],
  gweru: [-19.45, 29.8167],
  masvingo: [-20.0744, 30.8328],
  kwekwe: [-18.9281, 29.8149],
  kadoma: [-18.3333, 29.9153],
  chinhoyi: [-17.3667, 30.2],
  kariba: [-16.5167, 28.8],
  hwange: [-18.3646, 26.4988],
  beitbridge: [-22.2167, 30.0],
  marondera: [-18.1853, 31.5519],
  chegutu: [-18.1302, 30.1407],
  zvishavane: [-20.3267, 30.0665],
  gwanda: [-20.9333, 29.0],
  plumtree: [-20.4833, 27.8167],
  chiredzi: [-21.05, 31.6667],
  bindura: [-17.3019, 31.3306],
  rusape: [-18.5278, 32.1284],
  johannesburg: [-26.2041, 28.0473],
  pretoria: [-25.7479, 28.2293],
  polokwane: [-23.9045, 29.4689],
  musina: [-22.35, 30.0333],
  durban: [-29.8587, 31.0218],
  "cape town": [-33.9249, 18.4241],
  gaborone: [-24.6282, 25.9231],
  francistown: [-21.17, 27.5078],
  kasane: [-17.8167, 25.15],
  lusaka: [-15.3875, 28.3228],
  livingstone: [-17.8419, 25.8543],
  ndola: [-12.9587, 28.6366],
  maputo: [-25.9692, 32.5732],
  beira: [-19.8436, 34.8389],
  tete: [-16.1564, 33.5867],
  lilongwe: [-13.9626, 33.7741],
  blantyre: [-15.7861, 35.0058],
  windhoek: [-22.5609, 17.0658],
  "dar es salaam": [-6.7924, 39.2083],
  norton: [-17.8833, 30.7],
  nyazura: [-18.7167, 32.1667],
  lupane: [-18.9315, 27.807],
  "cross dete": [-18.6206, 26.8656],
  chivhu: [-19.0211, 30.8922],
  mvuma: [-19.2792, 30.5283],
  ngundu: [-20.7833, 30.7333],
  rutenga: [-21.2667, 30.7333],
  bubi: [-21.4833, 30.55],
  karoi: [-16.8099, 29.6925],
  makuti: [-16.3, 29.2333],
  midrand: [-25.9992, 28.1263],
  triangle: [-21.0333, 31.45],
  nyika: [-20.0667, 31.15],
  "birchenough bridge": [-19.9667, 32.35],
  mokopane: [-24.1944, 29.0097],
  makhado: [-23.0436, 29.9058],
  "west nicholson": [-21.0667, 29.3667],
  lubumbashi: [-11.6876, 27.5026],
};

export const cityKey = (name = "") => String(name).split(",")[0].trim().toLowerCase();
export const countryOf = (name = "") => (String(name).includes(",") ? String(name).split(",").slice(1).join(",").trim() : "Zimbabwe");

const toRad = (d) => (d * Math.PI) / 180;
export const distanceKm = ([lat1, lon1], [lat2, lon2]) => {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
};

// Nearest served city (from the backend option list) to a coordinate.
export const nearestCity = (point, cityOptions) => {
  let best = null;
  cityOptions.forEach((opt) => {
    const c = CITY_COORDS[cityKey(opt.label)];
    if (!c) return;
    const d = distanceKm(point, c);
    if (!best || d < best.km) best = { option: opt, km: d };
  });
  return best;
};

const cache = new Map();
let inflight;

// Fetch OSM place suggestions for a query (debounce in the caller).
export async function searchPlaces(query) {
  const q = query.trim();
  if (q.length < 3) return [];
  if (cache.has(q)) return cache.get(q);
  inflight?.abort();
  inflight = new AbortController();
  const url = `${PHOTON_URL}?q=${encodeURIComponent(q)}&limit=6&lang=en&bbox=${SADC_BBOX}&lat=${BIAS.lat}&lon=${BIAS.lon}`;
  try {
    const res = await fetch(url, { signal: inflight.signal });
    if (!res.ok) return [];
    const json = await res.json();
    const places = (json.features || []).map((f) => {
      const p = f.properties || {};
      const [lon, lat] = f.geometry?.coordinates || [];
      const area = [p.district, p.city || p.county, p.state].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i && v !== p.name);
      return {
        key: `${p.osm_type}${p.osm_id}`,
        name: p.name || p.street || q,
        context: [...area.slice(0, 2), p.country].filter(Boolean).join(", "),
        point: [lat, lon],
      };
    });
    cache.set(q, places);
    return places;
  } catch (e) {
    return []; // offline / aborted / rate-limited: fall back to our own city list
  }
}

// Locally stored Unsplash photos (see public/img/places/credits.json).
const PHOTO_SLUGS = new Set(["mutare", "gweru", 
  "victoria-falls", "harare", "bulawayo", "johannesburg", "masvingo", "kariba", "gaborone", "lusaka",
  "cape-town", "pretoria", "windhoek", "dar-es-salaam", "lilongwe", "musina",
]);
export const photoFor = (name, size = "sm") => {
  const slug = cityKey(name).replace(/\s+/g, "-");
  if (!PHOTO_SLUGS.has(slug)) return null;
  return `${process.env.PUBLIC_URL || ""}/img/places/${size === "lg" ? "" : "sm/"}${slug}.webp`;
};
