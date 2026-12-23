const test = require("node:test");
const assert = require("node:assert/strict");
const WorkspaceLogic = require("../src/workspace-logic.js");

test("workspace sync copies counter rules but preserves target history and statistics", () => {
  const source = {
    lastCount: 48,
    step: 2,
    resetTo: 4,
    stopAt: 100,
    maxCopies: 20,
    mathMode: "hex",
    probability: 0.75,
    continueAfterError: true,
    pendingCount: null
  };
  const target = {
    ...source,
    lastCount: 10,
    step: 1,
    copies: 9,
    lifetimeCopies: 100,
    events: [{ label: "Historique conservé" }],
    pendingCount: null
  };

  const result = WorkspaceLogic.synchronizeCounterState(source, target);

  assert.equal(result.lastCount, source.lastCount);
  assert.equal(result.step, source.step);
  assert.equal(result.mathMode, source.mathMode);
  assert.equal(result.copies, target.copies);
  assert.equal(result.lifetimeCopies, target.lifetimeCopies);
  assert.deepEqual(result.events, target.events);
  assert.notEqual(result, target);
});

test("workspace sync refuses to overwrite an unconfirmed copied number", () => {
  assert.throws(
    () => WorkspaceLogic.synchronizeCounterState({ pendingCount: 12 }, { pendingCount: null }),
    /nombre en attente dans l’espace source/
  );
  assert.throws(
    () => WorkspaceLogic.synchronizeCounterState({ pendingCount: null }, { pendingCount: 12 }),
    /nombre en attente dans l’espace cible/
  );
});
