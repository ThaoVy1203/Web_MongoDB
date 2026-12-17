import test from "node:test";
import assert from "node:assert/strict";
import {extractSchema,prepareSchema,fieldsSchema,provider} from "../src/routes/v1/assistantRouter.js";
test("Reject unsupported files, oversized images and empty issue descriptions",()=>{
  assert(extractSchema.validate({image:"https://example.org/image"}).error);
  assert(extractSchema.validate({image:"data:image/jpeg;base64,"+"A".repeat(4400000)}).error);
  assert(prepareSchema.validate({recordId:"abc",description:""}).error);
  assert(!prepareSchema.validate({recordId:"abc",description:"Máy tắt khi quay video",images:[],ai:true}).error);
  assert(!extractSchema.validate({image:"data:image/png;base64,aGVsbG8="}).error);
});
test("OCR fields reject invented dates and unsupported warranty durations",()=>{
  assert(fieldsSchema.validate({purchaseDate:"yesterday"}).error);
  assert(fieldsSchema.validate({periodMonths:99}).error);
  const data=fieldsSchema.validate({productName:"Phone",customerCode:"OTHER"},{stripUnknown:true}).value;
  assert.equal(data.customerCode,undefined);
});
test("Separate model configuration is required before sending private data",()=>{
  const saved={...process.env};
  try{delete process.env.TOKENHARBOR_API_KEY;process.env.ASSISTANT_PROVIDER="tokenharbor";assert.throws(()=>provider("VISION"),{statusCode:503});}
  finally{process.env=saved;}
});
