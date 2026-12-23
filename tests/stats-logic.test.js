const test = require("node:test");
const assert = require("node:assert/strict");
const { buildActivity, summarize } = require("../src/stats-logic.js");

test("summary combines lifetime totals and elapsed session time", () => {
  const now = Date.parse("2025-01-08T12:00:00.000Z");
  const metrics = summarize({
    lifetimeCopies: 12,
    lifetimeConfirmed: 9,
    lifetimeMistakes: 2,
    sessionsStarted: 3,
    bestCount: 25,
    bestStreak: 6,
    currentStreak: 2,
    totalSessionSeconds: 1800,
    sessionStartedAt: "2025-01-08T11:00:00.000Z"
  }, now);

  assert.equal(metrics.lifetimeCopies, 12);
  assert.equal(metrics.confirmationRate, 75);
  assert.equal(metrics.errorRate, 17);
  assert.equal(metrics.sessionsStarted, 3);
  assert.equal(metrics.totalSessionSeconds, 5400);
  assert.equal(metrics.currentSessionSeconds, 3600);
  assert.equal(metrics.averageConfirmationsPerSession, 3);
});

test("daily activity filters event types and ignores events outside the period", () => {
  const now = Date.parse("2025-01-08T12:00:00.000Z");
  const activity = buildActivity([
    { type: "copy", at: new Date(now - 60_000).toISOString() },
    { type: "copy", at: new Date(now - 30_000).toISOString() },
    { type: "confirm", at: new Date(now - 20_000).toISOString() },
    { type: "mistake", at: "2024-12-01T12:00:00.000Z" },
    { type: "settings", at: new Date(now - 10_000).toISOString() }
  ], 7, "copy", now);

  assert.equal(activity.series.length, 7);
  assert.equal(activity.totals.copies, 2);
  assert.equal(activity.totals.confirmations, 0);
  assert.equal(activity.totals.mistakes, 0);
  assert.equal(activity.visibleEvents, 2);
  assert.equal(activity.busiestDay.copies, 2);
  assert.equal(activity.activeDays, 1);
  assert.equal(activity.dailyAverage, 0.3);
  assert.equal(activity.hours.length, 24);
  assert.equal(activity.hours.reduce((total, hour) => total + hour.total, 0), 2);
});

test("activity includes hourly type totals and busiest-hour metrics", () => {
  const now = new Date(2025, 0, 8, 23, 0).getTime();
  const activity = buildActivity([
    { type: "copy", at: new Date(2025, 0, 8, 9, 0).toISOString() },
    { type: "confirm", at: new Date(2025, 0, 8, 9, 15).toISOString() },
    { type: "mistake", at: new Date(2025, 0, 8, 14, 15).toISOString() }
  ], 7, "all", now);

  assert.equal(activity.hours[9].copies, 1);
  assert.equal(activity.hours[9].confirmations, 1);
  assert.equal(activity.hours[9].total, 2);
  assert.equal(activity.hours[14].mistakes, 1);
  assert.equal(activity.busiestHour, 9);
  assert.equal(activity.activeDays, 1);
  assert.equal(activity.dailyAverage, 0.4);
});

test("activity rejects unsupported periods and filters", () => {
  assert.throws(() => buildActivity([], 14), /7, 30 ou 90/);
  assert.throws(() => buildActivity([], 7, "settings"), /filtre/);
});
