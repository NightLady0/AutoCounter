const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
const markup = fs.readFileSync(path.join(__dirname, "..", "src", "index.html"), "utf8");
const elementMap = renderer.match(/const elements = \{([\s\S]*?)\n\};/);

test("renderer references only declared elements", () => {
  assert.ok(elementMap, "renderer element map exists");
  const declared = new Set([...elementMap[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:/gm)].map((match) => match[1]));
  const referenced = new Set([...renderer.matchAll(/\belements\.([A-Za-z_$][\w$]*)/g)].map((match) => match[1]));

  assert.deepEqual([...referenced].filter((name) => !declared.has(name)), []);
});

test("renderer ID selectors exist in the application markup", () => {
  assert.ok(elementMap, "renderer element map exists");
  const queriedIds = [...elementMap[1].matchAll(/document\.querySelector\("#([^"]+)"\)/g)].map((match) => match[1]);
  const markupIds = new Set([...markup.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));

  assert.deepEqual(queriedIds.filter((id) => !markupIds.has(id)), []);
});
