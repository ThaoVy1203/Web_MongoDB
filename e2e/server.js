import { createRequire } from "node:module";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { simulatedService } from "./services.js";

const requireBackend = createRequire(new URL("../backend/package.json", import.meta.url));
const express = requireBackend("express");
const mongoose = requireBackend("mongoose");

// Use the application's routers, middleware, indexes and validators, without the production scheduler.
export async function startApp(t, live = null) {
  const tmp = await mkdtemp(join(tmpdir(), "warranty-e2e-"));
  t.after(async () => rm(tmp, { recursive: true, force: true }));
  const dist = join(tmp, "site");
  execFileSync(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "build", "--outDir", dist, "--logLevel", "error"],
    {
      cwd: resolve("frontend"),
      env: { ...process.env, VITE_API_URL: "/v1", NODE_ENV: "production" },
      stdio: "inherit",
    },
  );
  const mongo = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1" } });
  const uri = mongo.getUri();
  if (!uri.startsWith("mongodb://127.0.0.1:")) throw Error("Refusing nonlocal test database");
  Object.assign(process.env, {
    DOTENV_CONFIG_PATH: join(tmp, "no.env"),
    NODE_ENV: "test",
    MONGO_URI: uri,
    DATABASE_NAME: "warranty_e2e",
    WARRANTY_CRAWL: "off",
    WARRANTY_BRIEFS: "off",
    GOOGLE_PLACES_API_KEY: "test-only",
    SEARCHAPI_API_KEY: "test-only",
    SEARCHAPI_DAILY_LIMIT: "10",
    SEARCHAPI_CREDIT_LIMIT: "100",
    SEARCHAPI_HOURLY_LIMIT: "20",
    ASSISTANT_PROVIDER: "tokenharbor",
    TOKENHARBOR_API_KEY: "test-only",
    TOKENHARBOR_BASE_URL: "https://ai.invalid/v1",
    ASSISTANT_TEXT_MODEL: "text-test",
    ASSISTANT_VISION_MODEL: "vision-test",
    ...live?.settings,
  });
  let server;
  t.after(async () => {
    server?.closeAllConnections();
    if (server) await new Promise((done) => server.close(done));
    await mongoose.disconnect();
    await mongo.stop();
  });
  const realFetch = globalThis.fetch;
  const calls = [];
  if (!live)
    t.mock.method(globalThis, "fetch", async (url, options) => {
      if (new URL(url).hostname === "127.0.0.1") return realFetch(url, options);
      return simulatedService(new URL(url), options, calls);
    });
  const { APIs_V1 } = await import("../backend/src/routes/v1/index.js");
  const { errorHandlingMiddleware, notFoundHandler } = await import(
    "../backend/src/middlewares/errorHandlingMiddleware.js"
  );
  await mongoose.connect(uri, { dbName: "warranty_e2e" });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const app = express();
  app.use(express.json({ limit: "10mb" }));
  app.use("/v1", APIs_V1.Router, notFoundHandler);
  app.use(express.static(dist));
  app.get("/{*path}", (_req, res) => res.sendFile(join(dist, "index.html")));
  app.use(errorHandlingMiddleware);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  async function api(path, { method = "GET", token, body } = {}) {
    const res = await realFetch(base + "/v1" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  }
  return { api, base, tmp, calls, db: mongoose.connection.db, live };
}
