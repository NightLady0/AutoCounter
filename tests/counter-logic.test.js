const test = require("node:test");
const assert = require("node:assert/strict");
const { canCopy, cleanState, formatCount, nextCount } = require("../src/counter-logic.js");
const {
  acceleratorFromKeyboardEvent,
  canonicalizeAccelerator,
  defaultShortcutPreferences,
  validateShortcutPreferences
} = require("../src/shortcut-logic.js");
const {
  DEFAULT_WORKSPACE_ID,
  normalizeWorkspaceId,
  stateStorageKey,
  validateWorkspaceList
} = require("../src/workspace-logic.js");

test("the configured step determines the next count", () => {
  assert.equal(nextCount({ lastCount: 8, step: 3 }), 11);
});

test("legacy saved settings receive safe defaults for new options", () => {
  const state = cleanState({ lastCount: 12, mathMode: "hex", events: [] });
  assert.equal(state.step, 1);
  assert.equal(state.resetTo, 0);
  assert.equal(state.lastCount, 12);
});

test("legacy activity migrates into lifetime statistics", () => {
  const state = cleanState({
    lastCount: 7,
    copies: 3,
    confirmed: 2,
    mistakes: 1,
    events: [
      { type: "confirm", label: "Confirmé", count: 7, at: "2025-01-01T00:00:00.000Z" },
      { type: "mistake", label: "Erreur", at: "2025-01-01T00:00:00.000Z" },
      { type: "copy", label: "Copié", at: "2025-01-01T00:00:00.000Z" }
    ]
  });

  assert.equal(state.lifetimeCopies, 3);
  assert.equal(state.lifetimeConfirmed, 2);
  assert.equal(state.lifetimeMistakes, 1);
  assert.equal(state.bestCount, 7);
});

test("copy limits prevent exceeding the target and copy quota", () => {
  assert.equal(canCopy({ lastCount: 8, step: 2, stopAt: 9, maxCopies: 0, copies: 0, paused: false, pendingCount: null }), false);
  assert.equal(canCopy({ lastCount: 8, step: 1, stopAt: 0, maxCopies: 2, copies: 2, paused: false, pendingCount: null }), false);
});

test("formats preserve the requested count and honor a zero probability", () => {
  assert.equal(formatCount(1, { mathMode: "addition", probability: 0 }, true, () => 0.5), "1");
  assert.equal(formatCount(136, { mathMode: "sixseven", probability: 1 }), "67+67+2");
});

test("random formatting produces a bounded supported style", () => {
  const result = formatCount(10, { mathMode: "random", probability: 1 }, true, () => 0.25);
  assert.equal(result, "0xa");
});

test("shortcut combinations are normalized and ignore unmodified keys", () => {
  assert.equal(canonicalizeAccelerator("shift+ctrl+c"), "Ctrl+Shift+C");
  assert.equal(acceleratorFromKeyboardEvent({ ctrlKey: true, shiftKey: true, altKey: false, key: "c" }), "Ctrl+Shift+C");
  assert.equal(acceleratorFromKeyboardEvent({ ctrlKey: false, shiftKey: false, altKey: false, key: "c" }), null);
});

test("reserved or malformed shortcuts are rejected", () => {
  assert.equal(canonicalizeAccelerator("Alt+F4"), null);
  assert.equal(canonicalizeAccelerator("Ctrl+"), null);
});

test("enabled shortcuts must be unique while disabled shortcuts may be reused", () => {
  const shortcuts = defaultShortcutPreferences();
  shortcuts["confirm-count"].accelerator = shortcuts["copy-next"].accelerator;
  assert.throws(() => validateShortcutPreferences(shortcuts), /même raccourci/);

  shortcuts["confirm-count"].enabled = false;
  assert.equal(
    validateShortcutPreferences(shortcuts)["confirm-count"].enabled,
    false
  );
});

test("workspaces keep legacy data in the principal space and isolate new spaces", () => {
  const first = "b2e037b1-ef24-4b89-8b64-4ba6653f8a12";
  const second = "9ba83a72-5a02-48d0-81ad-49c7a92a3940";
  assert.equal(stateStorageKey(DEFAULT_WORKSPACE_ID), "autocounter.state.v1");
  assert.notEqual(stateStorageKey(first), stateStorageKey(second));
  assert.equal(normalizeWorkspaceId("not-an-id"), null);
});

test("workspace catalog validation preserves the principal space and rejects duplicates", () => {
  assert.deepEqual(validateWorkspaceList([{ id: "default", name: "Principal" }]), [
    { id: "default", name: "Principal" }
  ]);
  assert.throws(() => validateWorkspaceList([
    { id: "default", name: "Principal" },
    { id: "b2e037b1-ef24-4b89-8b64-4ba6653f8a12", name: "Principal" }
  ]), /uniques/);
});
