import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSettingsForm, mergeSettings, DEFAULT_SETTINGS } from "../src/lib/validations/settings";
import { ticketSchema, announcementSchema, replySchema } from "../src/lib/validations/support";
import { grantBundleSchema, renewSchema } from "../src/lib/validations/admin";

const u = "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10";
const form = { site_name: "المُعَلِّم", site_tagline: "شعار", description: "وصف", logo_url: "", colors_navy: "#101D35", colors_brand: "#2563EB", colors_gold: "#F2B84B",
  contact_email: "", contact_phone: "0100", contact_whatsapp: "", social_facebook: "https://facebook.com/x", social_youtube: "", social_instagram: "", social_tiktok: "", social_telegram: "",
  registration_open: "on", registration_email_required: undefined, notif_lesson: "on", notif_exam: "on", notif_result: undefined, notif_expiry: "on", notif_exam_soon: "on", courses_landing_limit: "6" };

test("نموذج الإعدادات الصحيح", () => {
  const r = parseSettingsForm(form);
  assert.equal(r.success, true);
  if (r.success) { assert.equal(r.data.registration.open, true); assert.equal(r.data.registration.email_required, false); assert.equal(r.data.notifications.result, false); assert.equal(r.data.logo_url, undefined); assert.equal(r.data.courses.landing_limit, 6); }
});
test("يرفض ألوانًا وروابط غير آمنة وحدودًا خاطئة", () => {
  assert.equal(parseSettingsForm({ ...form, colors_brand: "red" }).success, false);
  assert.equal(parseSettingsForm({ ...form, colors_gold: "#12345" }).success, false);
  assert.equal(parseSettingsForm({ ...form, colors_navy: "#fff;}body{display:none" }).success, false);
  assert.equal(parseSettingsForm({ ...form, social_facebook: "http://facebook.com/x" }).success, false);
  assert.equal(parseSettingsForm({ ...form, social_youtube: "javascript:alert(1)" }).success, false);
  assert.equal(parseSettingsForm({ ...form, logo_url: "http://x.com/a.png" }).success, false);
  assert.equal(parseSettingsForm({ ...form, courses_landing_limit: "50" }).success, false);
  assert.equal(parseSettingsForm({ ...form, site_name: " " }).success, false);
  assert.equal(parseSettingsForm({ ...form, contact_email: "bad" }).success, false);
});
test("دمج القيم المخزنة: القيم التالفة تعود للافتراضي", () => {
  const s = mergeSettings([{ key: "site_name", value: "منصتي" }, { key: "colors", value: { navy: "bad", brand: "#000000", gold: "#111111" } }, { key: "social", value: { facebook: "http://x", youtube: "https://y.com/c" } }, { key: "courses", value: { landing_limit: 999 } }, { key: "registration", value: { open: false } }, { key: "notifications", value: { lesson: false } }]);
  assert.equal(s.site_name, "منصتي");
  assert.deepEqual(s.colors, DEFAULT_SETTINGS.colors);
  assert.equal(s.social.facebook, undefined); assert.equal(s.social.youtube, "https://y.com/c");
  assert.equal(s.courses.landing_limit, 6);
  assert.equal(s.registration.open, false); assert.equal(s.notifications.lesson, false); assert.equal(s.notifications.exam, true);
  assert.deepEqual(mergeSettings([]), DEFAULT_SETTINGS);
});
test("الدعم والإعلانات", () => {
  assert.equal(ticketSchema.safeParse({ subject: "الفيديو لا يعمل", body: "لا يظهر الفيديو عندي" }).success, true);
  assert.equal(ticketSchema.safeParse({ subject: "x", body: "y" }).success, false);
  assert.equal(replySchema.safeParse({ ticketId: u, body: " " }).success, false);
  assert.equal(announcementSchema.safeParse({ title: "إعلان", body: "نص الإعلان", scope: "all" }).success, true);
  assert.equal(announcementSchema.safeParse({ title: "إعلان", body: "نص الإعلان", scope: "course" }).success, false);
  assert.equal(announcementSchema.safeParse({ title: "إعلان", body: "نص الإعلان", scope: "grade", targetId: u }).success, true);
  assert.equal(announcementSchema.safeParse({ title: "إعلان", body: "نص الإعلان", scope: "weird" }).success, false);
});
test("المبالغ المستلمة", () => {
  const g = grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u], amounts: { [u]: "250" }, reason: "نقدي" });
  assert.equal(g.success, true); if (g.success) assert.equal(g.data.amounts[u], 250);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u], amounts: { [u]: "-1" }, reason: "نقدي" }).success, false);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u], reason: "نقدي" }).success, true);
  const r = renewSchema.safeParse({ id: u, days: "30", amount: "", reason: "تجديد" });
  assert.equal(r.success, true); if (r.success) assert.equal(r.data.amount, undefined);
});
