import test from "node:test";
import assert from "node:assert/strict";
import { orderedDevices, rankStores, searchAreas, searchStores } from "../src/utils/storeSearch.js";

const origin = { lat: 21.03, lng: 105.78 };
function point(name, latitude, osm_key = "shop") {
  return {
    properties: { name, countrycode: "VN", osm_key, osm_type: "N", osm_id: latitude },
    geometry: { type: "Point", coordinates: [origin.lng, latitude] },
  };
}

test("Nearby providers are ranked by distance after filtering and deduplication", () => {
  const features = [
    point("FPT Shop", 21.1), point("CellphoneS", 21.031),
    point("FPT Shop", 21.04), point("FPTShop", 21.04001),
    point("FPT Shop", 22), point("FPT Shop", 21.032, "highway"),
  ];
  const results = rankStores(features, "fpt shop", origin);
  assert.deepEqual(results.map(r => r.lat), [21.04, 21.1]);
  assert.ok(Math.abs(results[0].km - 1.112) < 0.01);
  assert.deepEqual(rankStores(features, "", origin), []);
});

test("nearby chain results keep branches after the third map marker", () => {
  const data=Array.from({length:8},(_,i)=>point("Hoàng Hà Mobile",21.03+i*.001));
  assert.equal(rankStores(data,"Hoang Ha Mobile",origin).length,8);
});

test("Vietnamese names allow accents and spaces but not partial brand names", () => {
  assert.equal(rankStores([point("Siêu thị Điện Máy Xanh", 21.03)], "dienmayxanh", origin).length, 1);
  assert.equal(rankStores([point("Pineapple", 21.03)], "Apple", origin).length, 0);
});

test("Soonest expiring device comes first, before active and inactive devices", () => {
  const rows = ["expired", "active", "expiring", "expiring", "rejected"]
    .map((computedStatus, i) => ({ computedStatus, endDate: new Date(100 - i), i }));
  assert.deepEqual(orderedDevices(rows).map(r => r.i), [3, 2, 1, 0, 4]);
});

test("Area selection ignores shops and non-Vietnamese locations, search only uses the provider and map position", async t => {
  const outside = point("City", 21, "place");
  outside.properties.countrycode = "LA";
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(new URL(url).searchParams);
    return Response.json({ features: [outside, point("Hà Nội", 21, "place"), point("CellphoneS", 21.03)] });
  });
  const areas = await searchAreas("Hà Nội");
  assert.deepEqual(areas.map(a => a.label), ["Hà Nội"]);
  const stores = await searchStores("CellphoneS", { ...areas[0], serial: "private" });
  assert.equal(stores.length, 1);
  assert.equal(calls[1].get("lang"), "default");
  assert.equal(calls[1].get("lat"), "21");
  assert.ok(!calls[1].toString().includes("private"));
});
