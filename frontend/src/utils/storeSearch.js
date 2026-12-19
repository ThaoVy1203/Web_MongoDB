// Only a provider name and a rounded search origin go to Photon.
export const providerNames = ["CellphoneS", "FPT Shop", "T&T Center", "Thế Giới Di Động", "Điện Máy Xanh", "Điện Thoại Vui", "Hoàng Hà Mobile", "Phong Vũ"];

const normalize = (s) => String(s ?? "").toLowerCase().normalize("NFD")
  .replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[^a-z0-9]/g, "");
const cache = new Map();

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function address(p) {
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  return [...new Set([street, p.locality, p.district, p.city, p.county, p.state].filter(Boolean))].join(", ");
}

async function search(params) {
  // Keep the local OSM name even when the browser prefers English.
  const key = new URLSearchParams({ ...params, lang: "default" }).toString();
  const saved = cache.get(key);
  if (saved?.until > Date.now()) return saved.promise;
  const promise = fetch("https://photon.komoot.io/api/?" + key, {
    signal: AbortSignal.timeout(10000), referrerPolicy: "no-referrer",
  }).then(async (response) => {
    if (!response.ok) throw new Error("Map unavailable");
    const { features } = await response.json();
    return features.filter(f => f.properties?.countrycode === "VN" && f.properties.name &&
      f.geometry?.type === "Point" && f.geometry.coordinates?.length === 2 &&
      f.geometry.coordinates.every(Number.isFinite));
  }).catch(error => { cache.delete(key); throw error; });
  if (cache.size >= 40) cache.delete(cache.keys().next().value);
  cache.set(key, { until: Date.now() + 300000, promise });
  return promise;
}

export async function searchAreas(query) {
  const features = await search({ q: query.trim(), bbox: "102,8,110,24", limit: 15 });
  const areas = new Map();
  for (const { properties: p, geometry } of features) {
    if (!["place", "boundary", "highway"].includes(p.osm_key)) continue;
    const label = [...new Set([p.name, p.district, p.city, p.state].filter(Boolean))].join(", ");
    const [lng, lat] = geometry.coordinates;
    if (!areas.has(label)) areas.set(label, { label, lat, lng });
  }
  return [...areas.values()].slice(0, 6);
}

export function rankStores(features, provider, origin) {
  const key = normalize(provider);
  if (!key) return [];
  const results = [];
  for (const { properties: p, geometry } of features) {
    if (!["shop", "office", "craft"].includes(p.osm_key) && p.osm_value !== "repair_service") continue;
    const words = p.name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const matches = words.some((_, start) => {
      let part = "";
      for (let i = start; i < words.length && part.length < key.length; i++) {
        part += normalize(words[i]);
        if (part === key) return true;
      }
      return false;
    });
    if (!matches) continue;
    const [lng, lat] = geometry.coordinates;
    const km = distanceKm(origin, { lat, lng });
    if (km > 50 || results.some(r => distanceKm(r, { lat, lng }) < 0.03)) continue;
    const type = ({N:"node",W:"way",R:"relation"})[p.osm_type] || p.osm_type;
    results.push({ id: type + p.osm_id, name: p.name, address: address(p), lat, lng, km,
      street:p.housenumber && p.street ? p.housenumber + " " + p.street : "", city:p.city || p.state || "" });
  }
  return results.sort((a, b) => a.km - b.km).slice(0, 50);
}

export async function searchStores(provider, origin) {
  const lat = +origin.lat.toFixed(3), lon = +origin.lng.toFixed(3);
  const bbox = [lon - 0.51, lat - 0.46, lon + 0.51, lat + 0.46].map(n => n.toFixed(3)).join(",");
  const q = providerNames.find(p => normalize(p) === normalize(provider)) || provider.trim();
  const features = await search({ q, lat, lon, bbox, limit: 50 });
  return rankStores(features, provider, origin);
}

export function orderedDevices(records) {
  const order = { expiring: 0, active: 1, expired: 2, rejected: 3 };
  return [...records].sort((a,b) => order[a.computedStatus] - order[b.computedStatus] ||
    new Date(a.endDate) - new Date(b.endDate));
}
