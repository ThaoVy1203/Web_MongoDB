import { distanceKm } from "./storeSearch.js";
import { recommend } from "./warrantyRank.js";

const plain = s => (s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
  .replace(/đ/g,"d").replace(/\b(duong|pho|d)\b/g,"").replace(/[\s.,]/g,"");

export function combineStores(origin, provider, points, signals) {
  const list = [];
  for (const {_id,verified:v,result} of signals?.saved || []) {
    if (!v || !result?.matched || !Number.isFinite(v.lat) || !Number.isFinite(v.lng)) continue;
    const km=distanceKm(origin,v);
    if (km>50 || list.some(s=>s.reviews.url===result.url)) continue;
    list.push({...v,km,id:_id || result.url,name:provider,verifiedId:_id,address:result.address,
      reviews:result, rating:result.rating, votes:result.total});
  }
  points.forEach((point,i)=>{
    const same = list.filter(s=>{
      const meters=distanceKm(point,s)*1000;
      if (point.street) return meters<120 && plain(point.street)===plain(s.street);
      const street=plain(s.street.replace(/^[\d\s/-]+/,""));
      return meters<60 && street && plain(point.address).includes(street);
    });
    if (same.length===1) same[0].feedback=signals?.branches?.[i];
    else list.push({...point,feedback:signals?.branches?.[i]});
  });
  return list.sort((a,b)=>a.km-b.km);
}

// Keep marker numbers stable when reordering rows. A small sample is pulled towards 4/5.
export function storeOrder(stores, mode) {
  const order=stores.map((_,i)=>i);
  if (mode==="near") return order;
  if (mode==="rating") return order.sort((a,b)=>(stores[b].rating||0)-(stores[a].rating||0) ||
    (stores[b].votes||0)-(stores[a].votes||0));
  const pick=recommend(stores,stores.map(s=>s.feedback));
  if (pick!==null) return [pick,...order.filter(i=>i!==pick)];
  const score=s=>{
    const n=s.votes>0 && s.rating ? s.votes : 0;
    const rating=(n*(s.rating||0)+4*50)/(n+50);
    return .55*rating/5+.45/(1+s.km/5);
  };
  return order.sort((a,b)=>score(stores[b])-score(stores[a]));
}

export async function drivingRoute(origin, store, signal) {
  const coords = p=>p.lng.toFixed(4)+","+p.lat.toFixed(4);
  const path="/route/v1/driving/"+coords(origin)+";"+coords(store)+"?overview=full&geometries=geojson";
  let res;
  try {
    const timeout=AbortSignal.timeout(5500);
    res=await fetch("https://router.project-osrm.org"+path,{signal:signal?AbortSignal.any([timeout,signal]):timeout});
  } catch(error) {
    if (signal?.aborted) throw error;
  }
  if (!res || res.status>=500) {
    res=await fetch("https://routing.openstreetmap.de/routed-car"+path,{signal});
  }
  if (!res.ok) throw Error("route");
  const route=(await res.json()).routes?.[0];
  const points=route?.geometry?.coordinates;
  if (!Array.isArray(points) || points.length<2 || !Number.isFinite(route.duration) || !Number.isFinite(route.distance)
    || !points.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))) throw Error("route");
  const gap=(p,s)=>distanceKm({lat:p[1],lng:p[0]},s);
  if (gap(points[0],origin)>.25 || gap(points.at(-1),store)>.25) throw Error("route");
  return {km:route.distance/1000,minutes:Math.max(1,Math.round(route.duration/60)),points:points.map(([lng,lat])=>[lat,lng])};
}
