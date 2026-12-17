import test from "node:test";
import assert from "node:assert/strict";
import { recommend } from "../src/utils/warrantyRank.js";
test("wait for comparable samples and balance reliability against distance",()=>{
  const stores=[{km:1},{km:1.2}];
  const good={positive:18,neutral:0,total:20},bad={positive:5,neutral:0,total:20};
  assert.equal(recommend(stores,[bad,good]),1);
  assert.equal(recommend(stores,[good,good]),0);
  assert.equal(recommend(stores,[good,{...bad,total:4}]),null);
  assert.equal(recommend(stores,[]),null);
});
