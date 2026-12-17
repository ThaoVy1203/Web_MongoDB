import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {once} from "node:events";
import {assistantRouter} from "../src/routes/v1/assistantRouter.js";
import {User} from "../src/models/userModel.js";
import {recordService} from "../src/services/recordService.js";
import {jwtConfig} from "../src/config/jwt.js";
import {errorHandlingMiddleware} from "../src/middlewares/errorHandlingMiddleware.js";
test("Assistant authenticates, scopes records and validates AI output",async t=>{
  const app=express();app.use(express.json());app.use(assistantRouter);app.use(errorHandlingMiddleware);
  const server=app.listen(0,"127.0.0.1");t.after(()=>server.close());await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port;
  const token=jwtConfig.generateAccessToken({userId:"test",sessionId:"session"});
  t.mock.method(User,"findOne",()=>({lean:async()=>({role:"customer",customerCode:"A"})}));
  t.mock.method(recordService,"getRecordDetail",async(id,user)=>{
    assert.equal(user.customerCode,"A");
    if(id!=="own")throw Object.assign(Error("Not found"),{statusCode:404});
    return {productName:"Phone",serialNumber:"ABC",warrantyProvider:"Shop",endDate:"2027-01-01"};
  });
  const post=(path,body,auth=true)=>fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)});
  assert.equal((await post("/extract",{},false)).status,401);
  assert.equal((await post("/extract",{image:"bad"})).status,400);
  assert.equal((await post("/prepare",{recordId:"other",description:"Machine stops working"})).status,404);
  const res=await post("/prepare",{recordId:"own",description:"Machine stops working"});
  assert.equal(res.status,200);assert.equal((await res.json()).data.record.serialNumber,"ABC");
});
