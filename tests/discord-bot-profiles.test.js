const test = require("node:test");
const assert = require("node:assert/strict");
const Profiles = require("../src/discord-bot-profiles.js");
const { DEFAULT_CONFIG } = require("../src/discord-bot-logic.js");

const validConfig = {
  ...DEFAULT_CONFIG,
  guildId: "12345678901234567",
  channelId: "22345678901234567"
};
const secondProfileId = "e67a27d7-4754-45ca-9851-eeb6db6501e9";

test("legacy single-bot configuration migrates into the first encrypted profile", () => {
  const [profile] = Profiles.decodeSavedPayload({
    version: 1,
    token: "abcdefghijklmnopqrstuvwxyz",
    config: validConfig
  });
  assert.equal(profile.id, "default");
  assert.equal(profile.name, "Bot 1");
  assert.equal(profile.config.channelId, validConfig.channelId);
  assert.equal(profile.token, "abcdefghijklmnopqrstuvwxyz");
});

test("profile validation limits names, IDs, count and duplicates", () => {
  assert.throws(() => Profiles.validateProfileList([]), /conserver entre 1 et 20/);
  assert.throws(() => Profiles.validateProfileList([
    { id: "default", name: "Bot", token: "", config: null },
    { id: secondProfileId, name: "bot", token: "", config: null }
  ]), /uniques/);
  assert.throws(() => Profiles.validateProfileName(" ".repeat(2)), /1 à 40/);
  assert.throws(() => Profiles.validateProfileId("not-a-profile-id"), /identifiant/);
});

test("concurrent bot starts are capped and cannot target an already active channel", () => {
  assert.throws(
    () => Profiles.assertCanStartProfile("channel-6", ["channel-1", "channel-2", "channel-3", "channel-4", "channel-5"]),
    /limite de 5/
  );
  assert.throws(
    () => Profiles.assertCanStartProfile("channel-3", ["channel-1", "channel-3"]),
    /déjà actif dans le salon/
  );
  assert.doesNotThrow(() => Profiles.assertCanStartProfile("channel-6", ["channel-1", "channel-3"]));
});

test("public profile snapshots never expose bot tokens", () => {
  const [profile] = Profiles.validateProfileList([{
    id: "default",
    name: "Bot principal",
    token: "abcdefghijklmnopqrstuvwxyz",
    config: validConfig
  }]);
  const snapshot = Profiles.toPublicProfile(profile);
  assert.equal(snapshot.hasToken, true);
  assert.equal(Object.hasOwn(snapshot, "token"), false);
  assert.equal(snapshot.config.channelId, validConfig.channelId);
});

test("profile defaults allow creating a blank setup without accepting invalid saved config", () => {
  assert.equal(Profiles.createDefaultProfile().config, null);
  assert.throws(() => Profiles.validateProfileList([{
    id: "default",
    name: "Bot 1",
    token: "",
    config: { ...DEFAULT_CONFIG }
  }]), /IDs du serveur et du salon/);
});
