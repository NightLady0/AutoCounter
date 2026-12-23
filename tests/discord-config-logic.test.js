const test = require("node:test");
const assert = require("node:assert/strict");
const { validateConfig } = require("../src/discord-config-logic.js");

test("local Discord IDs are trimmed and optional", () => {
  assert.deepEqual(validateConfig({
    guildId: " 12345678901234567 ",
    channelId: ""
  }), {
    guildId: "12345678901234567",
    channelId: ""
  });
});

test("local Discord IDs must be 17 to 20 decimal digits", () => {
  assert.throws(() => validateConfig({ guildId: "server-1", channelId: "" }), /17 à 20 chiffres/);
  assert.throws(() => validateConfig({ guildId: "", channelId: "1234" }), /17 à 20 chiffres/);
});

test("local Discord config must be an object", () => {
  assert.throws(() => validateConfig(null), /configuration locale Discord/);
});
