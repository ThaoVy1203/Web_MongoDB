import test from "node:test";
import assert from "node:assert/strict";
import { deviceFilter, uniqueDevice } from "../src/utils/deviceSearch.js";

const devices = [
  { productName: "iPhone 15", warrantyProvider: "Điện Máy Xanh", serialNumber: "ABC-12", customerPhone: "090 123 4567" },
  { productName: "iPhone 15", warrantyProvider: "FPT Shop", serialNumber: "ABC-123", imei: "112233", wbCode: "WB-234", customerPhone: "0901234567" }
];

test("Vietnamese search combines model and provider, ignoring spacing and accents", () => {
  assert.deepEqual(devices.filter(deviceFilter("  DIEN may   iphone15 ")), [devices[0]]);
  assert.deepEqual(devices.filter(deviceFilter("   ")), devices);
  assert.deepEqual(devices.filter(deviceFilter("???")), []);
});

test("shared names and phone numbers require a choice", () => {
  for (const q of ["iphone", "0901234567"]) {
    const matches = devices.filter(deviceFilter(q));
    assert.equal(matches.length, 2);
    assert.equal(uniqueDevice(matches, q), null);
  }
});

test("exact serial takes precedence over partial matches, IMEI and warranty codes still work", () => {
  assert.equal(uniqueDevice(devices.filter(deviceFilter("abc-12")), "abc-12"), devices[0]);
  for (const query of ["112233", "wb234", "FPT"]) {
    assert.deepEqual(devices.filter(deviceFilter(query)), [devices[1]]);
  }
});
