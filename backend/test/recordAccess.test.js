import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { APIs_V1 } from "../src/routes/v1/index.js";
import { errorHandlingMiddleware, notFoundHandler } from "../src/middlewares/errorHandlingMiddleware.js";
import { recordService } from "../src/services/recordService.js";
import { WarrantyRecord } from "../src/models/warrantyRecordModel.js";

test("Private routes reject guests before validation and legacy endpoints are offline", async t => {
  const app = express();
  app.use("/v1", APIs_V1.Router);
  app.use(notFoundHandler, errorHandlingMiddleware);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  for (const route of [
    "GET /records", "POST /records", "GET /records/lookup?q=ABC", "POST /records/batch-check",
    "GET /records/ABC", "PATCH /records/ABC", "DELETE /records/ABC", "POST /records/ABC/renew",
    "GET /auth/me", "POST /auth/logout",
  ]) {
    const [method, path] = route.split(" ");
    const response = await fetch(base + path, { method });
    assert.equal(response.status, 401, route);
  }
  for (const path of ["/tickets", "/customers", "/products", "/analytics/overview", "/ai/expiring-advisor", "/seed"]) {
    const response = await fetch(base + path, { method: path === "/seed" ? "POST" : "GET" });
    assert.equal(response.status, 404, path);
  }
});

const account = { role: "customer", customerCode: "KH-TEST", email: "owner@example.com" };

test("Queries always restrict by account, including phone lookup and mutations", async t => {
  t.mock.method(WarrantyRecord, "find", filter => {
    assert.deepEqual(filter, { customerCode: account.customerCode });
    return { sort: async () => [] };
  });
  t.mock.method(WarrantyRecord, "findOne", async filter => {
    assert.equal(filter.customerCode, account.customerCode);
    return null;
  });
  const list = await recordService.listRecords({ mine: false, customerCode: "OTHER" }, account);
  assert.equal(list.counts.all, 0);
  assert.equal(await recordService.lookupDevice("0901234567", account), null);
  assert.equal((await recordService.batchCheckSerials(["ABC"], account))[0].found, false);
  await assert.rejects(recordService.getRecordDetail("0123456789abcdef01234567", account), { statusCode: 404 });
  await assert.rejects(recordService.updateRecord("ABC", {}, account), { statusCode: 404 });
  await assert.rejects(recordService.renewRecord("ABC", {}, account), { statusCode: 404 });
  await assert.rejects(recordService.deleteRecord("ABC", account), { statusCode: 404 });
  await assert.rejects(recordService.listRecords({}, { role: "customer" }), { statusCode: 403 });
});

test("Creating a record ignores ownership fields supplied by the client", async t => {
  t.mock.method(WarrantyRecord, "findOne", async () => null);
  t.mock.method(WarrantyRecord, "exists", async () => false);
  t.mock.method(WarrantyRecord, "create", async data => data);
  const record = await recordService.createRecord({
    productName: "Device", serialNumber: "ABC", warrantyProvider: "Store",
    customerCode: "OTHER", customerEmail: "other@example.com"
  }, account);
  assert.equal(record.customerCode, account.customerCode);
  assert.equal(record.customerEmail, account.email);
});
