import test from "node:test";
import assert from "node:assert/strict";
import { reminderWindow } from "../src/utils/calendar.js";

test("Calendar starts at 9am Vietnam time a week before expiry and lasts an hour", () => {
  const now = new Date("2026-11-01T02:00Z");
  const { startDate, endDate } = reminderWindow(new Date("2026-12-10T00:00+07:00"), 7, now);
  assert.equal(startDate.toISOString(), "2026-12-03T02:00:00.000Z");
  assert.equal(endDate - startDate, 3600000);
});

test("Late calendar exports start promptly instead of after the warranty day", () => {
  const now = new Date("2026-12-10T08:00Z");
  const { startDate } = reminderWindow(new Date("2026-12-10T00:00Z"), 7, now);
  assert.equal(startDate - now, 60000);
});
