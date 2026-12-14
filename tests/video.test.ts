import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVideoUrl, embedUrl } from "../src/lib/video";

test("روابط YouTube بأشكالها", () => {
  for (const u of ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5", "https://youtube.com/embed/dQw4w9WgXcQ", "https://www.youtube.com/shorts/dQw4w9WgXcQ"])
    assert.deepEqual(parseVideoUrl(u), { provider: "youtube", ref: "dQw4w9WgXcQ" }, u);
});
test("Vimeo وملف مباشر", () => {
  assert.deepEqual(parseVideoUrl("https://vimeo.com/123456789"), { provider: "vimeo", ref: "123456789" });
  assert.deepEqual(parseVideoUrl("https://vimeo.com/123456789/abcdef1234"), { provider: "vimeo", ref: "123456789:abcdef1234" });
  assert.equal(parseVideoUrl("https://cdn.example.com/a/b.mp4")?.provider, "url");
});
test("يرفض روابط غير آمنة أو غير مدعومة", () => {
  for (const u of ["http://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=short", "https://example.com/page.html", "not a url", ""])
    assert.equal(parseVideoUrl(u), null, u);
});
test("رابط التضمين", () => {
  assert.match(embedUrl({ provider: "youtube", ref: "dQw4w9WgXcQ" })!, /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  assert.equal(embedUrl({ provider: "youtube", ref: "x\"><script>" }), null);
  assert.equal(embedUrl({ provider: "vimeo", ref: "12:abc" }), "https://player.vimeo.com/video/12?h=abc".replace("abc", "abc"));
  assert.equal(embedUrl({ provider: "vimeo", ref: "evil" }), null);
  assert.equal(embedUrl({ provider: "url", ref: "https://a/b.mp4" }), null);
});
