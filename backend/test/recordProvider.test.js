import test from "node:test";
import assert from "node:assert/strict";
import { recordValidation } from "../src/validations/recordValidation.js";
import { decorateRecord } from "../src/utils/formatters.js";

test("Create validates the provider and keeps purchase location separate", async () => {
  const body = { serialNumber: "ABC", productName: "Điện thoại", purchasePlace: "Đại lý A" };
  for (const warrantyProvider of [undefined, "  ", "!", "x".repeat(121)]) {
    let error;
    await recordValidation.create({ body: { ...body, warrantyProvider } }, null, err => { error = err; });
    assert.equal(error.statusCode, 400);
  }
  const request = { body: { ...body, warrantyProvider: "  Đơn vị B  " } };
  await recordValidation.create(request, null, assert.ifError);
  assert.equal(request.body.warrantyProvider, "Đơn vị B");
  assert.equal(request.body.purchasePlace, "Đại lý A");
});

test("Expiry uses Vietnam calendar days including today and day 30, excluding revoked records", t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-14T20:00:00+07:00") });
  for (const [days, status] of [[-1, "expired"], [0, "expiring"], [30, "expiring"], [31, "active"]]) {
    const endDate = new Date(Date.parse("2026-12-14T00:00:00+07:00") + days * 86400000);
    const record = decorateRecord({ endDate });
    assert.equal(record.daysRemaining, days);
    assert.equal(record.computedStatus, status);
    assert.equal(decorateRecord({ endDate, statusOverride: "rejected" }).computedStatus, "rejected");
  }
});
