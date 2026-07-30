import assert from "node:assert/strict";
import test from "node:test";
import { defaultConfig, escapeHtml, generateCardHtml, generateVCard, normalizeConfig, safeUrl } from "../app/card.ts";
import { fingerprintCard } from "../app/counter.ts";

test("configuration round-trips through JSON", () => {
  const parsed = normalizeConfig(JSON.parse(JSON.stringify(defaultConfig)));
  assert.deepEqual(normalizeConfig(JSON.parse(JSON.stringify(parsed))), parsed);
});

test("HTML escaping blocks executable markup", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert(1)">`), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
});

test("URL handling permits only HTTP protocols", () => {
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("https://example.com/card"), "https://example.com/card");
});

test("vCard escapes delimiters and uses CRLF", () => {
  const card = generateVCard({ ...defaultConfig, name: "Morgan, Alex", bio: "Line one\nLine two; ok" });
  assert.match(card, /FN:Morgan\\, Alex/);
  assert.match(card, /NOTE:Line one\\nLine two\\; ok/);
  assert.ok(card.includes("\r\n"));
});

test("standalone card works without a public URL", async () => {
  const html = await generateCardHtml({ ...defaultConfig, publicUrl: "" });
  assert.match(html, /Scan to save this contact/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.match(html, /data:text\/vcard/);
});

test("local card fingerprint is deterministic and content-sensitive", async () => {
  const first = await fingerprintCard(defaultConfig);
  const same = await fingerprintCard({ ...defaultConfig });
  const changed = await fingerprintCard({ ...defaultConfig, name: "Jane Doe" });
  assert.equal(first, same);
  assert.notEqual(first, changed);
  assert.match(first, /^[a-f0-9]{64}$/);
});
