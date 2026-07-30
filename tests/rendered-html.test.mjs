import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("production output is a static GitHub Pages folder", async () => {
  const html = await readFile(new URL("dist/client/index.html", root), "utf8");
  await access(new URL("dist/client/.nojekyll", root));
  assert.match(html, /<title>FolioCard/);
  assert.match(html, /Make your introduction count/);
  assert.doesNotMatch(html, /(href|src)="\/(assets|_next)\//);
  assert.doesNotMatch(html, /codex-preview/);
});

test("exported HTML contains accessible product controls", async () => {
  const html = await readFile(new URL("dist/client/index.html", root), "utf8");
  assert.match(html, /aria-label="Card editor"/);
  assert.match(html, /aria-label="Live card preview"/);
  assert.match(html, /Export site/);
  assert.match(html, /Import JSON/);
});
