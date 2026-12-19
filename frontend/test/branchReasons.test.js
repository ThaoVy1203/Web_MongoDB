import test from "node:test";
import assert from "node:assert/strict";
import { branchReasons } from "../src/utils/branchReasons.js";

test("show the trade-off when the closer store has a lower rating", () => {
  const a={km:0.56,rating:4.8,votes:977,reviews:{count:20,warranty:8,stars:[2,1],topics:{staff:3}}};
  const b={km:5.21,rating:4.9,street:"460-462 Tôn Đức Thắng"};
  const [distance,rating,reviews]=branchReasons(a,[a,b]);
  assert.match(distance.detail,/Gần hơn 460-462 Tôn Đức Thắng/);
  assert.match(rating.detail,/Thấp hơn 0,1 sao/);
  assert.equal(reviews.detail,"3 bài chấm 1–2 sao · 3 bài nhắc nhân viên");
});

test("distinguish missing warranty feedback from an advantage", () => {
  const a={km:2,rating:4.2,votes:45,reviews:{count:9,warranty:0}};
  const [distance,rating,reviews]=branchReasons(a,[a,{km:1,street:"Hàm Nghi",rating:4.2}]);
  assert.match(distance.detail,/Xa hơn Hàm Nghi/);
  assert.match(rating.detail,/cùng số sao/);
  assert.match(reviews.value,/Chưa có/);
});
