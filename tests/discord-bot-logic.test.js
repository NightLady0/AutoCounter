const test = require("node:test");
const assert = require("node:assert/strict");
const DiscordBotCounter = require("../src/discord-bot.js");
const {
  DEFAULT_CONFIG,
  formatCount,
  isNewerSnowflake,
  parseCount,
  reactionResult,
  validateConfig,
  validateToken
} = require("../src/discord-bot-logic.js");

const validIds = {
  guildId: "12345678901234567",
  channelId: "22345678901234567"
};

test("bot configuration applies defaults but requires valid target IDs and a session bound", () => {
  const config = validateConfig({ ...DEFAULT_CONFIG, ...validIds });
  assert.equal(config.minInterval, 2);
  assert.equal(config.maxSends, 100);
  assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, ...validIds, minInterval: 1 }), /intervalle minimum/);
  assert.throws(() => validateConfig({
    ...DEFAULT_CONFIG,
    ...validIds,
    stopAt: 0,
    maxSends: 0,
    runFor: 0
  }), /au moins une limite/);
});

test("bot IDs and token values are validated before storage", () => {
  assert.throws(() => validateConfig({
    ...validIds,
    ...DEFAULT_CONFIG,
    botIds: ["not-an-id"]
  }), /identifiants Discord/);
  assert.throws(() => validateToken("short"), /jeton de bot/);
  assert.equal(validateToken("abcdefghijklmnopqrstuvwxyz"), "abcdefghijklmnopqrstuvwxyz");
});

test("message counts accept bounded math expressions and reject unsafe expressions", () => {
  assert.equal(parseCount("sqrt(144)"), 12);
  assert.equal(parseCount("1+2*3"), 7);
  assert.equal(parseCount("2^3"), 8);
  assert.equal(parseCount("factorial(5)"), 120);
  assert.equal(parseCount("0xff"), 255);
  assert.equal(parseCount("4.5"), 4);
  assert.equal(parseCount("5.5"), 6);
  assert.equal(parseCount("999/0"), null);
  assert.equal(parseCount("random()"), null);
  assert.equal(parseCount("globalThis.process.exit()"), null);
  assert.equal(parseCount("2^1025"), null);
  assert.equal(parseCount("x".repeat(201)), null);
  assert.equal(parseCount("42 accepted"), 42);
});

test("count formatting honors probability and safe supported styles", () => {
  assert.equal(formatCount(10, { mathMode: "addition", mathProbability: 0 }, () => 0.5), "10");
  assert.equal(formatCount(136, { mathMode: "sixseven", mathProbability: 1 }, () => 0), "67+67+2");
  assert.equal(formatCount(15, { mathMode: "sqrt", mathProbability: 1 }, () => 0), "sqrt(225)");
});

test("reaction markers and Discord snowflakes are classified precisely", () => {
  assert.equal(reactionResult("✅"), "correct");
  assert.equal(reactionResult("☑️"), "correct");
  assert.equal(reactionResult("❌"), "wrong");
  assert.equal(reactionResult("⚠️"), "warning");
  assert.equal(reactionResult("👍"), null);
  assert.equal(isNewerSnowflake("22345678901234567", "12345678901234567"), true);
  assert.equal(isNewerSnowflake("12345678901234567", "22345678901234567"), false);
});

test("the bot manager rejects invalid credentials without opening a connection", async () => {
  const counter = new DiscordBotCounter();
  await assert.rejects(
    counter.start("short", validateConfig({ ...DEFAULT_CONFIG, ...validIds })),
    /jeton de bot/
  );
  assert.equal(counter.getStatus().state, "disconnected");
  assert.equal((await counter.stop()).state, "disconnected");
});
