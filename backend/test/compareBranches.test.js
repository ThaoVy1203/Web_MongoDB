import test from "node:test";
import assert from "node:assert/strict";
import { directoryRows } from "../src/services/storeDirectory.js";
import { compareBranches } from "../src/services/compareBranches.js";

const origin={lat:16.06,lng:108.21};
const provider="Hoàng Hà Mobile";
const a={title:provider,address:"153-155 Nguyễn Văn Linh, Hải Châu, Đà Nẵng 550000, Việt Nam",place_id:"one",
  gps_coordinates:{latitude:16.0603,longitude:108.2152},rating:4.8,reviews:977};
const b={...a,place_id:"two",address:"460-462, Tôn Đức Thắng, Hòa Khánh, Đà Nẵng, Việt Nam"};
test("Maps discovery matches the provider and area, deduplicating by place id",()=>{
  const rows=directoryRows("Hoang Ha Mobile",origin,[a,a,b,{...a,title:"Khác",place_id:"foreign"},
    {...a,place_id:"far",gps_coordinates:{latitude:15,longitude:108}}]);
  assert.deepEqual(rows.map(r=>r.verified.street),["153-155 Nguyễn Văn Linh","460-462 Tôn Đức Thắng"]);
  assert.equal(rows[0].verified.city,"Đà Nẵng");
});
test("AI only uses server-verified review statistics and must choose an eligible branch",async()=>{
  const rows=directoryRows(provider,origin,[a,b]);
  const db={collection:()=>({find:()=>({limit:()=>({maxTimeMS:()=>({toArray:async()=>rows})})})})};
  const input={provider,...origin,ids:rows.map(r=>r._id)};
  await assert.rejects(compareBranches(db,input,assert.fail),e=>e.statusCode===409);
  for(const r of rows)Object.assign(r.result,{sample:"lowest_rating",count:8,mentions:{speed:3}});
  await assert.rejects(compareBranches(db,input,async()=>({id:9})),e=>e.statusCode===502);
  const pick=await compareBranches(db,input,async(task,prompt)=>{
    assert.equal(task,"TEXT");
    assert.doesNotMatch(prompt,/Nguyễn Văn Linh|108\.21|Hoàng Hà/);
    assert.equal(JSON.parse(prompt).choices[0].mentions.speed,3);
    return {id:2,reason:"Ưu tiên chi nhánh gần hơn.",question:"Có thể đặt lịch trước không?"};
  });
  assert.equal(pick.id,rows[1]._id);
  assert.deepEqual(await compareBranches(db,input,assert.fail),pick);
});
