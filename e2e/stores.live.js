import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { randomUUID } from "node:crypto";
import mongoose from "../backend/node_modules/mongoose/index.js";
import { startApp } from "./server.js";
import { openBrowser } from "./browser.js";

// Read only verified public branches. Account and device writes stay on the disposable server.
async function setup(t) {
  const env = parseEnv(await readFile("backend/.env", "utf8"));
  const settings = {
    GOOGLE_PLACES_API_KEY: "",
    WARRANTY_BRIEFS: env.WARRANTY_BRIEFS || "on",
    ASSISTANT_PROVIDER: env.ASSISTANT_PROVIDER || "tokenharbor",
    ASSISTANT_TEXT_MODEL: env.ASSISTANT_TEXT_MODEL || "",
    TOKENHARBOR_BASE_URL: env.TOKENHARBOR_BASE_URL || "",
    TOKENHARBOR_API_KEY: "",
  };
  for (const [key, value] of Object.entries(env)) {
    if (
      /^(SEARCHAPI_(API_KEY|CREDIT_LIMIT|DAILY_LIMIT|HOURLY_LIMIT)|(TOKENHARBOR|DEEPSEEK)_(API_KEY|MODEL|BASE_URL))$/.test(
        key,
      )
    )
      settings[key] = value;
  }
  assert(settings.SEARCHAPI_API_KEY?.trim(), "Missing SEARCHAPI_API_KEY");
  const app = await startApp(t, { settings });
  const { provider } = await import("../backend/src/services/assistantClient.js");
  const { reserveCredit } = await import("../backend/src/services/branchReviews.js");
  const ai = new URL(provider("TEXT").base);
  assert.equal(ai.protocol, "https:");
  const source = mongoose.createConnection(env.MONGO_URI || env.MONGO_DB_URI, {
    dbName: env.DATABASE_NAME || "warranty_ops_db",
    serverSelectionTimeoutMS: 10000,
  });
  t.after(() => source.close());
  await source.asPromise();
  const rows = await source.db
    .collection("searchApiBranches")
    .find(
      {
        "verified.provider": "FPT Shop",
        "result.matched": true,
        "result.address": /Đà Nẵng/i,
        expiresAt: { $gt: new Date() },
      },
      { projection: { verified: 1, result: 1, expiresAt: 1 } },
    )
    .limit(20)
    .toArray();
  assert(rows.length, "No unexpired verified FPT Shop in Đà Nẵng. Refresh the branch cache first.");
  await app.db.collection("searchApiBranches").insertMany(rows);

  // Keep the shared daily counter even though each run has a new local test database.
  const send = globalThis.fetch;
  const calls = new Set();
  t.after(() => {
    globalThis.fetch = send;
  });
  globalThis.fetch = async (url, options) => {
    const target = new URL(url);
    if (target.origin === app.base) return send(url, options);
    const search =
      target.origin === "https://www.searchapi.io" &&
      target.searchParams.get("engine") === "google_maps_reviews";
    const service = search ? "SearchApi" : target.origin === ai.origin ? "AI" : null;
    assert(service && !calls.has(service), "Unexpected external request or live budget exhausted");
    calls.add(service);
    if (search) await reserveCredit(source.db, settings.SEARCHAPI_API_KEY.trim());
    const response = await send(url, options);
    console.log(service, "HTTP", response.status);
    return response;
  };
  return { app, rows, calls };
}

test("Live FPT Shop • Đà Nẵng", async (t) => {
  const { app, rows, calls } = await setup(t);
  const owner = await app.api("/auth/register", {
    method: "POST",
    body: {
      fullname: "QA Live",
      email: "live@example.com",
      password: randomUUID() + "Aa1!",
    },
  });
  assert.equal(owner.status, 201, owner.message);
  const record = await app.api("/records", {
    method: "POST",
    token: owner.access_token,
    body: {
      productName: "Laptop QA",
      serialNumber: "LIVE-TEST",
      customerName: "QA Live",
      customerPhone: "0900000001",
      warrantyProvider: "FPT Shop",
      periodMonths: 12,
      purchaseDate: new Date(Date.now() - 350 * 86400000).toISOString(),
    },
  });
  assert.equal(record.status, 201, record.message);
  const { driver, check, go, find, click, btn, see, js, wait } = await openBrowser(t, app);
  const capture = async (selector, name) => {
    const element = await find(selector);
    await js("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", element);
    await mkdir("test-results", { recursive: true });
    await writeFile("test-results/" + name + ".png", await element.takeScreenshot(), "base64");
  };
  await check("LIVE01 Map, ranking, directions, verified reviews and AI", owner, async (context) => {
    await go("/stores?serial=LIVE-TEST");
    if (process.env.LIVE_GPS === "1") {
      await context.test("Browser geolocation with explicit user permission", async () => {
        assert(process.env.SHOW_BROWSER, "Set SHOW_BROWSER=1 to grant Chrome location permission");
        await click(btn("Dùng vị trí hiện tại"));
        await see("GPS ·");
        await find(".locator-pin");
      });
      // Keep the paid branch check in Đà Nẵng regardless of the device's location.
      await js("sessionStorage.clear()");
      await go("/stores?serial=LIVE-TEST");
    }
    await click(btn("Đà Nẵng"));
    await click(".locator-area");
    await find(".locator-pin");
    const first = ".store-choices button:first-child";
    const heading = async () => (await find(".locator-place h3")).getText();
    for (const mode of ["Gần nhất", "Điểm cao", "Cân bằng"]) {
      await click(btn(mode));
      await find(first + "[aria-pressed=true]");
      const address = await (await find(first + " strong")).getText();
      console.log(mode, address, await (await find(first + " .store-metrics")).getText());
      if (mode === "Gần nhất") assert.equal(await (await find(first + " .store-number")).getText(), "1");
      if (mode === "Điểm cao")
        assert(
          (await (await find(first + " .store-metrics")).getText()).includes(
            String(Math.max(...rows.map((r) => r.result.rating))),
          ),
        );
      if (mode === "Cân bằng") await find(first + " em");
    }
    await context.test("Road route from the selected area", async () => {
      await click(btn("Vẽ đường ô tô"));
      await find(".store-route b");
      console.log("OSRM", await (await find(".store-route b")).getText());
    });
    await click(btn("Điểm cao"));
    const top = await (await find(first + " strong")).getText();
    const row = rows.find((r) => r.verified.street === top) || rows[0];
    console.log(await (await find(".store-choices")).getText());
    const buttons = await driver.findElements({ css: ".store-choices button" });
    const index = (await Promise.all(buttons.map((b) => b.getText()))).findIndex((text) =>
      text.includes(row.verified.street),
    );
    assert(index >= 0, "Verified address missing from map");
    await click(".store-choices button:nth-child(" + (index + 1) + ")");
    await wait(async () => (await heading()).includes(row.verified.street), "Wrong branch");
    await see(row.result.address);
    await context.test("Road route to rated branch", async () => {
      await click(btn("Vẽ đường ô tô"));
      console.log("Rated route", await (await find(".store-route b")).getText());
    });
    await capture(".store-compare", "live-map");
    if (row.result.sample !== "lowest_rating") {
      await click(".branch-review .branch-fetch");
      await find(".review-themes");
      assert(calls.has("SearchApi"));
    } else console.log("Using an existing verified low-star sample");
    const result = async () =>
      (await app.db.collection("searchApiBranches").findOne({ _id: row._id })).result;
    const sample = await result();
    console.log(sample.rating, sample.total, sample.warranty, sample.url);
    await capture(".branch-review", "live-reviews");
    assert.equal(sample.sample, "lowest_rating");
    assert(sample.scanned > 0 && sample.scanned <= 20 && sample.count <= sample.scanned);
    console.log(sample.address, sample.count, "/", sample.scanned, "reviews", sample.mentions);
    await driver.wait(async () => !(await result()).pending, 75000, "AI pending", 1000);
    const { brief } = await result();
    assert(brief?.summary, "No AI summary returned for this sample");
    await see(brief.summary);
    await click(".branch-review summary");
    for (const question of brief.questions) await see(question);
    await capture(".branch-review", "live-reviews");
    console.log("AI", brief.summary);
    assert(
      await js(
        "return performance.getEntriesByType('resource').some(r=>r.name.includes('photon.komoot.io'))",
      ),
    );
  });
});
