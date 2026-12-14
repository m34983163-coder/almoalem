import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/lib/csv";

test("CSV: BOM وتهريب الفواصل والاقتباس والأسطر", () => {
  const c = toCsv(["الاسم", "المبلغ"], [["أحمد, علي", 150.5], ['قال "مرحبا"', 0], ["سطر\nجديد", null]]);
  assert.equal(c.charCodeAt(0), 0xfeff);
  assert.ok(c.includes('"أحمد, علي",150.5'));
  assert.ok(c.includes('"قال ""مرحبا""",0'));
  assert.ok(c.includes('"سطر\nجديد",'));
});
test("CSV: منع حقن الصيغ لكن الأرقام السالبة تبقى أرقامًا", () => {
  const c = toCsv(["a"], [["=HYPERLINK(\"x\")"], ["+1"], ["@cmd"], ["-5"], [-5]]);
  assert.ok(c.includes("'=HYPERLINK"));
  assert.ok(c.includes("'+1") && c.includes("'@cmd") && c.includes("'-5"));
  assert.ok(c.trim().endsWith("-5") && !c.trim().endsWith("'-5"));
});
