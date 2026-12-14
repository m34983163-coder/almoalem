import { test } from "node:test";
import assert from "node:assert/strict";
import { isCoverUrl, coverPublicUrl } from "../src/lib/cover";

const base = "https://abc.supabase.co";
test("رابط غلاف صحيح", () => assert.ok(isCoverUrl(coverPublicUrl(base, "u1/x.jpg"), base)));
test("رابط خارجي مرفوض", () => assert.ok(!isCoverUrl("https://evil.com/x.jpg", base)));
test("مخزن آخر مرفوض", () => assert.ok(!isCoverUrl(`${base}/storage/v1/object/public/course-files/x.pdf`, base)));
test("مسار فيه .. مرفوض", () => assert.ok(!isCoverUrl(`${base}/storage/v1/object/public/course-covers/../x`, base)));
test("بدون إعداد الأساس مرفوض", () => assert.ok(!isCoverUrl(coverPublicUrl(base, "a.png"), undefined)));
