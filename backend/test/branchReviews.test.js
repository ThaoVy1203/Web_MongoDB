import test from "node:test";
import assert from "node:assert/strict";
import {matchPlace,fetchBranch,reviewStats,branchReviews,vietnamDayStart} from "../src/services/branchReviews.js";

test("quota rolls over at midnight in Vietnam",()=>{
  const midnight=Date.parse("2026-12-17T00:00:00+07:00");
  assert.equal(vietnamDayStart(midnight-1),midnight-86400000);
  assert.equal(vietnamDayStart(midnight),midnight);
});

const input={id:"node132",provider:"Điện Máy Xanh",street:"12 Nguyễn Trãi",city:"Hà Nội",lat:21.03,lng:105.82};
const shop={place_id:"xyz",title:"Siêu thị Điện Máy Xanh",address:"12 Đ. Nguyễn Trãi, Thanh Xuân, Hà Nội 100000, Việt Nam",gps_coordinates:{latitude:21.0301,longitude:105.82}};
test("require matching chain, house, street, city and coordinates and reject ambiguity",()=>{
  assert.equal(matchPlace(input,{place_result:shop}),shop);
  for(const change of [{title:"Điện Máy XanhPlus"},{address:"120 Nguyễn Trãi, Hà Nội"},{address:"12 Nguyễn Trãi, Đà Nẵng"},
    {address:"12/1 Nguyễn Trãi, Hà Nội"},{gps_coordinates:{latitude:21.04,longitude:105.82}},{gps_coordinates:null}]) {
    assert.equal(matchPlace(input,{local_results:[{...shop,...change}]}),null);
  }
  assert.equal(matchPlace(input,{local_results:[shop,{...shop,place_id:"abc"}]}),null);
});

test("skip paid review call on uncertain place and verify response ID", async()=>{
  const calls=[];
  const result=await fetchBranch(input,async p=>{calls.push(p);return {local_results:[]};});
  assert.equal(result.matched,false);
  assert.equal(calls.length,1);
  await assert.rejects(fetchBranch(input,async p=>p.engine==="google_maps"?{local_results:[shop]}:{search_parameters:{place_id:"other"},reviews:[]}));
});

test("ask for one page with lowest scores first and exclude five stars",async()=>{
  const calls=[];
  const reviews=Array.from({length:25},(_,i)=>({review_id:String(i),rating:i===0?1:5,text:i===0?"Chờ linh kiện bảo hành lâu":"Mua máy",user:{name:"PRIVATE"}}));
  const result=await fetchBranch(input,async p=>{
    calls.push(p);
    return calls.length===1 ? {local_results:[shop]} : {reviews};
  });
  assert.deepEqual(calls[1],{engine:"google_maps_reviews",place_id:"xyz",num:20,sort_by:"lowest_rating"});
  assert.equal(calls.length,2);
  assert.equal(result.scanned,20);
  assert.equal(result.count,1);
  assert.equal(result.warranty,1);
  assert.deepEqual(result.stars,[1,0,0,0,0]);
  assert.equal(result.topics.parts,1);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|Chờ linh kiện/);
  assert.equal(reviewStats([reviews[0],reviews[0]]).count,1);
});

test("include four stars, count overlapping topics, skip blank, invalid and duplicate reviews",()=>{
  const sample=reviewStats([
    {review_id:"a",rating:4,text:"Nhân viên hẹn lại, chờ lâu khi bảo hành"},
    {review_id:"a",rating:4,text:"Nhân viên"},
    {review_id:"b",rating:1,text:"   "},
    {review_id:"c",rating:2,translated_text:"Nhân viên báo giá"},
    {review_id:"d",rating:0,text:"Không liên hệ được"},
    {review_id:"e",rating:5,text:"Bảo hành"}
  ]);
  assert.equal(sample.count,2);
  assert.equal(sample.warranty,1);
  assert.deepEqual(sample.stars,[0,0,0,1,0]);
  assert.deepEqual(sample.mentions,{staff:2,speed:1,cost:1});
});

test("missing house number and cache-only lookup never spend credits",async()=>{
  const db={collection:()=>({findOne:async()=>null})};
  assert.equal((await branchReviews(db,{...input,street:"Nguyễn Trãi"},assert.fail)).matched,false);
  assert.equal(await branchReviews(db,{...input,cacheOnly:true},assert.fail),null);
});
