import { day, digest, normalize } from "./warrantyFeed.js";
import { search } from "./branchReviews.js";
import ApiError from "../utils/apiError.js";

export const brand = name => normalize(name).replaceAll(" ", "");
const near = (a,b) => 111.32*Math.hypot(a.lat-b.lat,(a.lng-b.lng)*Math.cos(a.lat*Math.PI/180));
export function directoryRows(provider,origin,places) {
  const unique=new Map();
  const key=brand(provider);
  for(const place of places) {
    if(!place?.place_id || !place.address || place.permanently_closed || place.closed_forever) continue;
    const words=normalize(place.title).split(" ");
    if(!words.some((_,i)=>words.slice(i).some((_,j)=>words.slice(i,i+j+1).join("")===key))) continue;
    const {latitude:lat,longitude:lng}=place.gps_coordinates || {};
    if(![lat,lng].every(Number.isFinite) || near(origin,{lat,lng})>50) continue;
    const parts=place.address.split(",").map(s=>s.trim()).filter(Boolean);
    if(normalize(parts.at(-1))==="viet nam")parts.pop();
    if(parts.length<2) continue;
    const city=parts.at(-1).replace(/\s+\d{5,6}$/,"");
    const street=/^[\d– -]+$/.test(parts[0]) ? parts.slice(0,2).join(" ") : parts[0];
    const url="https://www.google.com/maps/search/?api=1&"+new URLSearchParams({query:place.title+" "+place.address,query_place_id:place.place_id});
    const result={matched:true,name:place.title,address:place.address,url,sample:"directory",
      rating:Number.isFinite(place.rating)?place.rating:null,total:Number.isInteger(place.reviews)?place.reviews:0};
    const _id=digest("maps:"+place.place_id);
    unique.set(_id,{_id,brand:key,verified:{provider,lat,lng,city,street},result});
  }
  return [...unique.values()];
}

export async function saveDirectory(db,provider,origin,places) {
  const rows=directoryRows(provider,origin,places);
  const cache=db.collection("searchApiBranches");
  const now=new Date();
  // Keep existing review samples and their original expiry.
  if(rows.length) await cache.bulkWrite(rows.map(({_id,...row})=>({updateOne:{
    filter:{_id},update:[{$set:{
      brand:{$literal:row.brand},verified:{$literal:row.verified},
      result:{$cond:[{$gt:["$expiresAt",now]},"$result",{$literal:row.result}]},
      expiresAt:{$cond:[{$gt:["$expiresAt",now]},"$expiresAt",new Date(+now+7*day)]}
    }}],upsert:true
  }})));
  return rows.length;
}

export async function nearby(db,provider,origin) {
  const filter={expiresAt:{$gt:new Date()},"result.matched":true,
    $or:[{brand:brand(provider)},{brand:{$exists:false},verified:{$exists:true}}]};
  if(origin) {
    filter["verified.lat"]={$gte:origin.lat-.46,$lte:origin.lat+.46};
    filter["verified.lng"]={$gte:origin.lng-.51,$lte:origin.lng+.51};
  }
  const rows=await db.collection("searchApiBranches").find(filter,{projection:{verified:1,result:1}})
    .limit(300).maxTimeMS(3000).toArray();
  const seen=new Map();
  for(const row of rows) {
    if(brand(row.verified?.provider)!==brand(provider) || (origin && near(origin,row.verified)>50))continue;
    const key=new URL(row.result.url).searchParams.get("query_place_id") || row._id;
    const old=seen.get(key);
    if(!old || (old.result.sample==="directory" && row.result.sample!=="directory") ||
      (row.result.sample==="lowest_rating" && old.result.sample!=="lowest_rating"))seen.set(key,row);
  }
  return [...seen.values()];
}

export const regionId = (provider,origin)=>digest([brand(provider),origin.lat.toFixed(1),origin.lng.toFixed(1)].join("|"));
export async function discover(db,provider,origin,call=params=>search(db,params)) {
  const _id=regionId(provider,origin);
  const cache=db.collection("branchRegions");
  const active=await cache.findOne({_id,until:{$gt:new Date()}});
  if(active?.done)return;
  const now=new Date();
  try {
    await cache.updateOne({_id,until:{$lte:now}},{$set:{until:new Date(+now+30000),done:false}},{upsert:true});
  } catch(e) {
    if(e.code===11000)throw new ApiError(409,"Đang tìm thêm chi nhánh, vui lòng đợi.");
    throw e;
  }
  try {
    const data=await call({engine:"google_maps",q:provider,ll:"@"+origin.lat.toFixed(2)+","+origin.lng.toFixed(2)+",12z"});
    const n=await saveDirectory(db,provider,origin,data.local_results || (data.place_result?[data.place_result]:[]));
    await cache.updateOne({_id},{$set:{until:new Date(+now+(n?6*day:3600000)),done:true}});
  } catch(e) {
    await cache.deleteOne({_id,done:false});
    throw e;
  }
}
