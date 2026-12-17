import test from "node:test";
import assert from "node:assert/strict";
import {combineStores,storeOrder,drivingRoute} from "../src/utils/storeChoices.js";

const origin={lat:16.06,lng:108.21};
const branch={_id:"A",verified:{street:"114 Hàm Nghi",city:"Đà Nẵng",lat:16.061,lng:108.21},
  result:{address:"114 Hàm Nghi, Đà Nẵng",matched:true,url:"https://example.org/a",rating:4.6,total:985}};
test("saved branch works without Photon and only merges into a nearby matching street",()=>{
  const point={id:"node1",street:"",address:"Đường Hàm Nghi, Đà Nẵng",km:.1,lat:16.0611,lng:108.21};
  const list=points=>combineStores(origin,"T&T Center",points,{saved:[branch],branches:[{total:8}]});
  assert.equal(list([])[0].id,"A");
  assert.equal(list([point]).length,1);
  assert.equal(list([point])[0].feedback.total,8);
  assert.equal(list([{...point,street:"116 Hàm Nghi"}]).length,2);
  assert.equal(list([{...point,address:"Đường Lê Duẩn"}]).length,2);
  assert.deepEqual(combineStores({lat:21,lng:105},"T&T Center",[],{saved:[branch]}),[]);
});
test("priorities keep stable marker indices and ignore the low-star sample",()=>{
  const stores=[{km:.3,rating:4.5,votes:1200,reviews:{warranty:18}},{km:3,rating:5,votes:1}];
  assert.deepEqual(storeOrder(stores,"smart"),[0,1]);
  assert.deepEqual(storeOrder(stores,"rating"),[1,0]);
  assert.deepEqual(storeOrder(stores,"near"),[0,1]);
});
test("OSRM converts longitude-first geometry and rejects routes snapped far away",async t=>{
  const points=[[108.21,16.06],[108.21,16.061]];
  t.mock.method(globalThis,"fetch",async()=>Response.json({routes:[{duration:80,distance:160,geometry:{coordinates:points}}]}));
  const route=await drivingRoute(origin,branch.verified);
  assert.deepEqual(route.points[0],[16.06,108.21]);
  assert.equal(route.km,.16);
  points[1]=[105,21];
  await assert.rejects(drivingRoute(origin,branch.verified));
});
test("switch routing hosts on gateway failure but never retry cancelled routes",async t=>{
  const calls=[];
  const controller=new AbortController();
  t.mock.method(globalThis,"fetch",async url=>{
    calls.push(url);
    if (controller.signal.aborted) throw Error("cancelled");
    return calls.length===1 ? new Response(null,{status:502}) :
      Response.json({routes:[{duration:80,distance:160,geometry:{coordinates:[[108.21,16.06],[108.21,16.061]]}}]});
  });
  await drivingRoute(origin,branch.verified,controller.signal);
  assert.ok(calls[1].includes("routing.openstreetmap.de"));
  controller.abort();
  await assert.rejects(drivingRoute(origin,branch.verified,controller.signal));
  assert.equal(calls.length,3);
});
