import { nearby, discover, brand } from "../../services/storeDirectory.js";
import { compareBranches } from "../../services/compareBranches.js";
import express from "express";
import mongoose from "mongoose";
import Joi from "joi";
import { authMiddleware, authorize } from "../../middlewares/authMiddleware.js";
import { insights, googleRatings } from "../../services/warrantyInsights.js";
import { branchReviews, refreshVerified } from "../../services/branchReviews.js";


export const warrantyRouter = express.Router();
warrantyRouter.use(authMiddleware,authorize("customer"));
const provider = Joi.string().trim().min(2).max(120).required();
const place = Joi.object({
  id:Joi.string().pattern(/^(node|way|relation)\d{1,20}$/).required(),
  street:Joi.string().max(200).allow("").default(""),
  city:Joi.string().max(120).allow("").default("")
});

const search = Joi.object({provider,lat:Joi.number().min(8).max(24).required(),lng:Joi.number().min(102).max(110.5).required()}).required();

const input = Joi.object({provider,origin:search.fork("provider",s=>s.forbidden()).optional(),
  stores:Joi.array().items(place).max(50).required()}).required();
const compare = search.keys({ids:Joi.array().items(Joi.string().hex().length(64)).min(2).max(6).unique().required()});
const attempts=new Map();
for(const [path,schema] of [["discover",search],["compare",compare]]) {
  warrantyRouter.post("/"+path,async(req,res)=>{
    const {value,error}=schema.validate(req.body);
    if(error || !brand(value.provider))return res.status(400).json({message:"Thông tin so sánh không hợp lệ."});
    const uid=String(req.user.userId), now=Date.now();
    for(const [id,r] of attempts)if(r.until<=now)attempts.delete(id);
    const bucket=attempts.get(uid)||{until:now+60000,count:0};
    if(++bucket.count>6)return res.status(429).json({message:"Vui lòng chờ một phút rồi thử lại."});
    attempts.set(uid,bucket);
    const db=mongoose.connection.db;
    if(path==="compare")return res.json(await compareBranches(db,value));
    await discover(db,value.provider,value);
    res.json({saved:await nearby(db,value.provider,value)});
  });
}

warrantyRouter.post("/signals",async(req,res)=>{
  const {value,error} = input.validate(req.body);
  if (error) return res.status(400).json({message:"Địa chỉ không hợp lệ."});
  const db=mongoose.connection.db;
  const [result,saved]=await Promise.all([
    insights(db,value.provider,value.stores),
    value.origin ? nearby(db,value.provider,value.origin) : []
  ]);
  res.json({...result,saved,placesEnabled:!!process.env.GOOGLE_PLACES_API_KEY,searchEnabled:!!process.env.SEARCHAPI_API_KEY?.trim()});
});

warrantyRouter.post("/verified-reviews",async(req,res)=>{
  const id=req.body?.id;
  if (typeof id!=="string" || !/^[a-f0-9]{64}$/.test(id)) return res.sendStatus(400);
  if (req.body.cacheOnly===true) {
    const row=await mongoose.connection.db.collection("searchApiBranches").findOne({_id:id,verified:{$exists:true},expiresAt:{$gt:new Date()}});
    return res.json({data:row?.result || null});
  }
  res.json({data:await refreshVerified(mongoose.connection.db,id)});
});

const branchInput = place.concat(search).keys({cacheOnly:Joi.boolean().default(false)});
const lookups = new Map();
warrantyRouter.post("/branch-reviews",async(req,res)=>{
  const {value,error} = branchInput.validate(req.body);
  if (error) return res.status(400).json({message:"Thông tin chi nhánh không hợp lệ."});
  if (!process.env.SEARCHAPI_API_KEY?.trim()) return res.status(503).json({message:"Chưa cấu hình SearchApi."});
  if (!value.cacheOnly) {
    const uid=String(req.user.userId), now=Date.now();
    for (const [id,entry] of lookups) if (entry.until<=now) lookups.delete(id);
    const entry=lookups.get(uid) || {until:now+60000,count:0};
    if (++entry.count>5) return res.status(429).json({message:"Vui lòng chờ một phút trước khi tra cứu tiếp."});
    lookups.set(uid,entry);
  }
  res.json({data:await branchReviews(mongoose.connection.db,value)});
});

let minute = 0, requests = 0;
const users = new Map();
warrantyRouter.post("/ratings",async(req,res)=>{
  const {value,error} = search.validate(req.body);
  if (error) return res.status(400).json({message:"Khu vực không hợp lệ."});
  if (!process.env.GOOGLE_PLACES_API_KEY) return res.sendStatus(503);
  const now = Math.floor(Date.now()/60000);
  if (minute!==now) { minute=now; requests=0; users.clear(); }
  const key = String(req.user.userId), count = users.get(key) || 0;
  if (count>=3 || requests>=20) return res.sendStatus(429);
  users.set(key,count+1);
  requests++;
  res.set("Cache-Control","no-store");
  try { res.json({places:await googleRatings(value)}); }
  catch { res.sendStatus(502); }
});
