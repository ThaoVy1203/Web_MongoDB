import { addressKey, brandKey, day, normalize, safeLink } from "./warrantyFeed.js";
import { evidence, briefId } from "./warrantyBrief.js";

export function summarize(rows) {
  const counts = {positive:0,neutral:0,negative:0};
  const groups = {VOZ:[],Facebook:[],other:[]};
  for (const row of rows) {
    if (Object.hasOwn(counts,row.label)) counts[row.label]++;
    const links = row.channel === 'VOZ' || row.channel === 'Facebook' ? groups[row.channel] : groups.other;
    if (links.length < 6 && safeLink(row.url)) {
      links.push({url:row.url, published:row.published, label:row.label, topic:row.topic,channel:row.channel,subject:row.subject});
    }
  }
  return {...counts,total:counts.positive+counts.neutral+counts.negative,facts:evidence(rows),links:Object.values(groups).flat()};
}

export async function insights(db,provider,stores) {
  const brand = brandKey(provider);
  if (!brand) return {branches:[],general:summarize([])};
  const addresses = stores.map(s=>addressKey(s.street,s.city));
  const keys = stores.map((s,i)=>[s.id,...(addresses[i] && addresses.filter(k=>k===addresses[i]).length===1 ? [addresses[i]] : [])]);
  // One bounded query for all nearby branches, even in dense cities.
  const rows = await db.collection("warrantySignals").find({
    brand,branch:{$in:["",...keys.flat()]},published:{$gte:new Date(Date.now()-365*day)},label:{$ne:"skip"}
  }, {projection:{branch:1,url:1,label:1,topic:1,published:1,channel:1,subject:1}})
    .sort({published:-1}).limit(100*(keys.length+1)).maxTimeMS(2000).toArray();
  const read = targets => summarize(rows.filter(row=>targets.includes(row.branch)).slice(0,100));
  const general=read([""]), branches=keys.map(read);
  const all = [general,...branches];
  const ids = all.map((r,i)=>briefId(r.facts,i>0));
  if (process.env.WARRANTY_BRIEFS!=="off" && all.some(r=>r.facts.count)) {
    const docs=await db.collection("warrantyBriefs").find({_id:{$in:ids},expiresAt:{$gt:new Date()},brief:{$exists:true}})
      .maxTimeMS(1500).toArray();
    all.forEach((r,i)=>{ r.brief=docs.find(d=>d._id===ids[i])?.brief; });
  }
  return {general,branches};
}

// Google Places is a separate, user-initiated view. No Places content in Mongo or AI.
export async function googleRatings({provider,lat,lng},request=fetch) {
  const res = await request("https://places.googleapis.com/v1/places:searchText",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(9000),
    headers:{
      "Content-Type":"application/json","X-Goog-Api-Key":process.env.GOOGLE_PLACES_API_KEY,
      "X-Goog-FieldMask":"places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.googleMapsLinks.reviewsUri,places.attributions,places.location"
    },
    body:JSON.stringify({textQuery:provider,languageCode:"vi",regionCode:"VN",pageSize:8,
      locationBias:{circle:{center:{latitude:lat,longitude:lng},radius:10000}}})
  });
  if (!res.ok) throw Error("Places unavailable");
  const data = await res.json();
  const key = normalize(provider).replaceAll(" ","");
  return (data.places || []).filter(p => {
    const words = normalize(p.displayName?.text).split(" ");
    return words.some((_,i)=>words.slice(i,i+key.length).some((_,j)=>words.slice(i,i+j+1).join("")===key))
      && p.location && Math.abs(p.location.latitude-lat)<0.45 && Math.abs(p.location.longitude-lng)<0.5;
  }).map(p=>({
    name:p.displayName.text,address:p.formattedAddress,rating:p.rating,count:p.userRatingCount,
    url:safeLink(p.googleMapsLinks?.reviewsUri) || safeLink(p.googleMapsUri),
    credits:(p.attributions || []).map(a=>({name:a.provider,url:safeLink(a.providerUri)}))
  }));
}
