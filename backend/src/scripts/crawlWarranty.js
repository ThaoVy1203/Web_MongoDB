import mongoose from "mongoose";
import { CONNECT_DB, CLOSE_DB } from "../config/mongodb.js";
import { crawl } from "../services/warrantyCrawler.js";

try {
  await CONNECT_DB();
  const results = await crawl(mongoose.connection.db);
  console.table(results.map(({host,checked,matched,added,failures,nextAt}) =>
    ({host,checked,matched,added,failures,nextAt})));
  if (!results.length) console.log("No feeds due.");
  if (results.some(r=>r.failures)) process.exitCode=1;
} catch (err) {
  console.error("Check MongoDB and WARRANTY_FEEDS",err.name);
  process.exitCode=1;
} finally {
  await CLOSE_DB();
}
