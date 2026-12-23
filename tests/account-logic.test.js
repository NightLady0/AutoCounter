const test = require("node:test");
const assert = require("node:assert/strict");
const AccountLogic = require("../src/account-logic.js");

test("Discord client and account IDs are validated as decimal snowflakes", () => {
  assert.equal(AccountLogic.validateClientId("12345678901234567"), "12345678901234567");
  assert.equal(AccountLogic.normalizeAccountId("12345678901234567"), "12345678901234567");
  assert.equal(AccountLogic.normalizeAccountId("local"), "local");
  assert.throws(() => AccountLogic.validateClientId("client-id"), /17 à 20 chiffres/);
});

test("OAuth authorization requests only identify and require PKCE", () => {
  const challenge = "a".repeat(43);
  const url = new URL(AccountLogic.buildAuthorizationUrl(
    "12345678901234567",
    "http://127.0.0.1:32178/oauth/callback",
    "b".repeat(43),
    challenge
  ));
  assert.equal(url.origin, "https://discord.com");
  assert.equal(url.searchParams.get("scope"), "identify");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("code_challenge"), challenge);
  assert.equal(url.searchParams.get("prompt"), "consent");
  assert.throws(
    () => AccountLogic.buildAuthorizationUrl("12345678901234567", "https://attacker.example", "b".repeat(43), challenge),
    /paramètres de sécurité OAuth/
  );
});

test("linked account metadata is normalized without credentials", () => {
  const account = AccountLogic.validateAccount({
    id: "12345678901234567",
    username: " example ",
    displayName: "Example",
    avatar: null,
    linkedAt: "2025-01-01T00:00:00.000Z",
    accessToken: "must-not-be-kept"
  });
  assert.deepEqual(account, {
    id: "12345678901234567",
    username: "example",
    displayName: "Example",
    avatar: null,
    linkedAt: "2025-01-01T00:00:00.000Z"
  });
  assert.throws(() => AccountLogic.validateAccountList([account, account]), /plusieurs fois/);
});

test("account scoped storage preserves existing local keys", () => {
  assert.equal(AccountLogic.storageKey("autocounter.state.v1", "local"), "autocounter.state.v1");
  assert.equal(
    AccountLogic.storageKey("autocounter.state.v1", "12345678901234567"),
    "autocounter.state.v1.account.12345678901234567"
  );
  assert.throws(() => AccountLogic.storageKey("state", "invalid"), /identifiant du compte/);
});
