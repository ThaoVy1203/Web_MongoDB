import test from "node:test";
import assert from "node:assert/strict";
import { filterRecentRelevantArticles, buildExactModelMatcher } from "../src/services/deviceIntelService.js";

test("Pixel generations and Pro variants have distinct searches", () => {
  const base = buildExactModelMatcher("Google Pixel 8 128GB");
  assert.equal(base.exactPhrase, "Pixel 8");
  assert(base.match("pixel 8 screen issue"));
  for (const model of ["pixel 8a", "pixel 8 pro", "pixel 9"]) assert(!base.match(model));
});

test("Vietnamese buying advice about an outdated model is not a fault report", () => {
  const titles = ["iPhone 15 Pro có lỗi thời?", "iPhone 15 Pro gặp lỗi sạc"];
  const rows = titles.map((title, i) => ({title,url:"https://example.org/"+i}));
  assert.deepEqual(filterRecentRelevantArticles(rows, "iPhone 15 Pro").map(r=>r.title), [titles[1]]);
});
