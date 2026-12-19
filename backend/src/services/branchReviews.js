import { randomUUID } from "node:crypto";
import { digest, normalize, day } from "./warrantyFeed.js";
import { writeBrief } from "./warrantyBrief.js";
import ApiError from "../utils/apiError.js";

const unavailable = () => new ApiError(502,"Chưa lấy được đánh giá từ SearchApi. Vui lòng thử lại sau.");
const streetKey = value => normalize(value.replace(/[/–-]/g, m=>m==="/"?" slash ":" dash "))
  .replace(/^so /,"").replace(/^(\d+[a-z]?) (d|duong|pho) /,"$1 ");
const cityKey = value => normalize(value).replace(/^(thanh pho|tp|tinh) /,"").replace(/^(hcm|tphcm)$/,"ho chi minh");
const validStreet = s => /^\d+[a-z]? [a-z0-9 ]{3,}/.test(streetKey(s));

export function matchPlace(input, data) {
  const {provider,street,city,lat,lng} = input;
  const brand = normalize(provider).replaceAll(" ","");
  const region = cityKey(city);
  if (!validStreet(street) || !brand || !region) return null;
  const matches = new Map();
  for (const p of [data.place_result,data.place_results,...(data.local_results || [])]) {
    if (!p?.place_id || !p.address || !p.gps_coordinates) continue;
    const {latitude,longitude} = p.gps_coordinates;
    if (![latitude,longitude].every(Number.isFinite)) continue;
    const meters = 111320 * Math.hypot(lat-latitude,(lng-longitude)*Math.cos(lat*Math.PI/180));
    if (meters>120) continue;
    const words = normalize(p.title).split(" ");
    if (!words.some((_,i)=>words.slice(i,i+brand.length).some((_,j)=>words.slice(i,i+j+1).join("")===brand))) continue;
    const parts = p.address.split(",").map(s=>s.trim());
    if (!parts.some(part=>streetKey(part)===streetKey(street))) continue;
    if (!parts.some(part=>cityKey(part.replace(/\s+\d{5,6}$/,""))===region)) continue;
    matches.set(p.place_id,p);
  }
  return matches.size===1 ? [...matches.values()][0] : null;
}

// Count outgoing calls conservatively, including timeouts. The total never resets on its own.
export function vietnamDayStart(now) {
  const offset=7*3600000;
  return Math.floor((now+offset)/day)*day-offset;
}

export async function reserveCredit(db,key,now=Date.now()) {
  const total = Number(process.env.SEARCHAPI_CREDIT_LIMIT || 100);
  const hourly = Number(process.env.SEARCHAPI_HOURLY_LIMIT || 20);
  const daily = Number(process.env.SEARCHAPI_DAILY_LIMIT || 10);
  const usage = db.collection("searchApiUsage");
  const _id=digest(key);
  if (![total,hourly,daily].every(n=>Number.isSafeInteger(n)&&n>0)) throw unavailable();
  await usage.updateOne({_id},{$setOnInsert:{total:0,times:[]}},{upsert:true});
  const recent = {$filter:{input:"$times",as:"ts",cond:{$gt:["$$ts",now-3600000]}}};
  const today = {$filter:{input:"$times",as:"ts",cond:{$gte:["$$ts",vietnamDayStart(now)]}}};
  // Keep the rolling hour across midnight, and check both windows in one atomic update.
  const updated=await usage.updateOne({_id,total:{$lt:total},$expr:{$and:[
    {$lt:[{$size:recent},hourly]},{$lt:[{$size:today},daily]}
  ]}},[{$set:{total:{$add:["$total",1]},times:{$concatArrays:[
    vietnamDayStart(now)<=now-3600000 ? today : recent,[now]
  ]}}}]);
  if (!updated.modifiedCount) {
    const state=await usage.findOne({_id});
    if (state?.total>=total) throw new ApiError(429,"Đã hết hạn mức SearchApi của ứng dụng.");
    if (state?.times.filter(ts=>ts>=vietnamDayStart(now)).length>=daily)
      throw new ApiError(429,"Đã dùng hết "+daily+" lượt hôm nay. Thử lại sau 0 giờ Việt Nam.");
    throw new ApiError(429,"Đã đạt giới hạn tra cứu SearchApi trong một giờ.");
  }
}

export async function search(db,params) {
  const key=process.env.SEARCHAPI_API_KEY?.trim();
  if (!key) throw new ApiError(503,"Chưa cấu hình SearchApi.");
  await reserveCredit(db,key);
  const url=new URL("https://www.searchapi.io/api/v1/search");
  url.search=new URLSearchParams({...params,hl:"vi"});
  try {
    const response=await fetch(url,{headers:{Authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(18000)});
    if (!response.ok) throw unavailable();
    const data=await response.json();
    if (data.error) throw unavailable();
    return data;
  } catch { throw unavailable(); }
}

export function reviewStats(rows) {
  const seen=new Set();
  const stars=[0,0,0,0,0], topics={}, mentions={};
  let warranty=0, count=0;
  const sample=rows.slice(0,20);
  for (const row of sample) {
    if (!row?.review_id || seen.has(row.review_id) || !Number.isInteger(row.rating) ||
      row.rating<1 || row.rating>4) continue;
    const text=normalize(row.text) || normalize(row.translated_text);
    if (!/[a-z]/.test(text)) continue;
    seen.add(row.review_id);
    count++;
    const related=/\b(bao hanh|warranty|cho linh kien|tiep nhan sua chua|doi tra|gui may di sua|doi may|tra may)\b/.test(text);
    const tags={
      parts:/\b(linh kien|thay pin|thay man hinh|phu tung)\b/,
      speed:/\b(tre hen|doi lau|cho lau|cho doi|cham tre|mat thoi gian|hen lai|qua lau|rat lau|slow|waiting)\b/,
      policy:/\b(doi tra|tu choi|chinh sach|dieu kien|hoan tien|tra hang|refund)\b/,
      staff:/\b(nhan vien|thai do|tu van vien|phuc vu|staff|rude)\b/,
      cost:/\b(chi phi|bao gia|thu phi|gia cao|tinh phi|phu phi)\b/,
      contact:/\b(khong nghe may|khong phan hoi|khong tra loi|khong lien lac)\b/
    };
    for(const [name,re] of Object.entries(tags)) {
      if(re.test(text)) mentions[name]=(mentions[name]||0)+1;
    }
    if (!related) continue;
    warranty++;
    if (Number.isInteger(row.rating) && row.rating>=1 && row.rating<=5) stars[row.rating-1]++;
    const topic=/\b(linh kien|thay pin|thay man hinh)\b/.test(text) ? "parts" :
      /\b(hen|cho doi|cham|nhanh|tre)\b/.test(text) ? "speed" :
      /\b(doi tra|tu choi|chinh sach|dieu kien)\b/.test(text) ? "policy" :
      /\b(nhan vien|thai do)\b/.test(text) ? "staff" : "warranty";
    topics[topic]=(topics[topic]||0)+1;
  }
  return {sample:"lowest_rating",scanned:sample.length,count,warranty,stars,topics,mentions};
}

export async function fetchBranch(input,call) {
  const {provider,street,city,lat,lng}=input;
  const found=await call({engine:"google_maps",q:[provider,street,city,"Việt Nam"].join(", "),ll:"@"+lat+","+lng+",17z"});
  const place=matchPlace(input,found);
  if (!place) return {matched:false};
  return loadReviews(place,call);
}

async function loadReviews(place,call) {
  const data=await call({engine:"google_maps_reviews",place_id:place.place_id,num:20,sort_by:"lowest_rating"});
  if ((data.search_parameters?.place_id && data.search_parameters.place_id!==place.place_id) ||
      !Array.isArray(data.reviews)) throw unavailable();
  const url="https://www.google.com/maps/search/?api=1&"+new URLSearchParams({query:place.title+" "+place.address,query_place_id:place.place_id});
  return {matched:true,name:place.title,address:place.address,rating:place.rating,total:place.reviews,url,
    ...reviewStats(data.reviews),updatedAt:new Date()};
}

// Reuse only the Maps ID from an already verified server record.
export async function refreshVerified(db,id,call=params=>search(db,params)) {
  const cache=db.collection("searchApiBranches");
  const now=new Date();
  const record=await cache.findOne({_id:id,verified:{$exists:true},expiresAt:{$gt:now}});
  if (!record?.result?.matched) throw new ApiError(404,"Địa chỉ đã hết hạn xác minh.");
  const old=record.result;
  if (old.sample==="lowest_rating") return old;
  const place_id=new URL(old.url).searchParams.get("query_place_id");
  if (!place_id) throw unavailable();
  const lock=await cache.updateOne({_id:id,"result.sample":{$ne:"lowest_rating"},
    $or:[{refreshUntil:{$exists:false}},{refreshUntil:{$lte:now}}]},
    {$set:{refreshUntil:new Date(+now+60000)}});
  if (!lock.modifiedCount) throw new ApiError(409,"Chi nhánh đang được cập nhật.");
  const result=await loadReviews({place_id,title:old.name,address:old.address,rating:old.rating,reviews:old.total},call);
  result.pending=!!Object.keys(result.mentions).length && process.env.WARRANTY_BRIEFS!=="off";
  await cache.updateOne({_id:id},{$set:{result,expiresAt:new Date(Date.now()+7*day)},$unset:{refreshUntil:""}});
  startBrief(cache,id,result);
  return result;
}

function startBrief(cache,_id,result) {
  if (!result.pending) return;
  createBrief(cache,_id,result)
    .catch(()=>cache.updateOne({_id,"result.updatedAt":result.updatedAt},{$set:{"result.pending":false}}))
    .catch(()=>console.warn("[warranty] Branch brief unavailable"));
}

async function createBrief(cache,_id,result) {
  const facts={count:result.count,channels:{"Google Maps":result.count},topics:result.mentions,
    sample:result.sample,warrantyMentions:result.warranty,sentiment:{positive:0,neutral:0,negative:0}};
  const brief=await writeBrief(facts,true);
  await cache.updateOne({_id,"result.updatedAt":result.updatedAt},{$set:{"result.brief":brief,"result.pending":false}});
}

export async function branchReviews(db,input,call=params=>search(db,params)) {
  if (!validStreet(input.street) || !cityKey(input.city)) return {matched:false};
  const cache=db.collection("searchApiBranches");
  const _id=digest(["lowest_rating",normalize(input.provider),input.id,streetKey(input.street),cityKey(input.city),
    input.lat.toFixed(5),input.lng.toFixed(5)].join("|"));
  const now=new Date();
  const hit=await cache.findOne({_id,expiresAt:{$gt:now}});
  if (hit?.result) return hit.verified ? {...hit.result,verifiedId:_id} : hit.result;
  if (input.cacheOnly) return null;
  const lease=randomUUID();
  try {
    await cache.findOneAndUpdate({_id,expiresAt:{$lte:now}},{$set:{lease,expiresAt:new Date(+now+60000)},$unset:{result:""}},{upsert:true});
  } catch (err) {
    if(err.code===11000) throw new ApiError(409,"Chi nhánh này đang được kiểm tra. Vui lòng thử lại sau ít giây.");
    throw err;
  }
  const result=await fetchBranch(input,call);
  result.pending=!!Object.keys(result.mentions || {}).length && process.env.WARRANTY_BRIEFS!=="off";
  await cache.updateOne({_id,lease},{$set:{result,...(result.matched ? {verified:{provider:input.provider,street:input.street,city:input.city,lat:input.lat,lng:input.lng},brand:normalize(input.provider).replaceAll(" ","")} : {}),expiresAt:new Date(Date.now()+(result.matched ? 7*day : 6*3600000))},$unset:{lease:""}});
  startBrief(cache,_id,result);
  return result.matched ? {...result,verifiedId:_id} : result;
}
