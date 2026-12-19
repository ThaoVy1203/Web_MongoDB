import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { warrantyRouter } from "../src/routes/v1/warrantyRouter.js";
import { errorHandlingMiddleware } from "../src/middlewares/errorHandlingMiddleware.js";
import { User } from "../src/models/userModel.js";
import { jwtConfig } from "../src/config/jwt.js";

test("signals and ratings require a customer, reject arbitrary URLs and invalid coordinates",async t=>{
  const app = express();
  app.use(express.json(),warrantyRouter,errorHandlingMiddleware);
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>server.close());
  await once(server,"listening");
  const token=jwtConfig.generateAccessToken({userId:"test",sessionId:"session"});
  let role="customer";
  t.mock.method(User,"findOne",()=>({lean:async()=>({role,_id:"test"})}));
  const post=(path,body,auth=true)=>fetch("http://127.0.0.1:"+server.address().port+path,{
    method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)
  });
  for(const path of ["/ratings","/signals","/branch-reviews","/compare","/discover"]) assert.equal((await post(path,{},false)).status,401);
  assert.equal((await post("/compare",{provider:"FPT Shop",lat:16,lng:108,ids:["x","x"]})).status,400);
  assert.equal((await post("/branch-reviews",{provider:"FPT Shop",id:"node1",lat:21,lng:105,place_id:"external"})).status,400);
  assert.equal((await post("/ratings",{provider:"FPT Shop",lat:0,lng:0})).status,400);
  const body = {provider:"Other provider",stores:[{id:"node325"}]};
  assert.equal((await post("/signals",{...body,url:"https://example.org"})).status,400);
  const res=await post("/signals",body);
  assert.equal(res.status,200);
  assert.equal((await res.json()).general.total,0);
  role="admin";
  assert.equal((await post("/signals",body)).status,403);
});
