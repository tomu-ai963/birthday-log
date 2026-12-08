// index.html の <script id="core"> ブロックを抜き出して、日付計算と検証をテストする。
// 実行: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const m = /<script id="core">([\s\S]*?)<\/script>/.exec(html);
if (!m) { throw new Error('index.html に <script id="core"> が見つかりません'); }
const C = new Function(m[1] + "\nreturn BirthdayCore;")();

const d = (y, mo, day) => new Date(y, mo - 1, day);
const md = (s) => C.parseDate(s);
const ymd = (date) => C.formatYMD(date);

test("isLeapYear", () => {
  assert.equal(C.isLeapYear(2024), true);
  assert.equal(C.isLeapYear(2025), false);
  assert.equal(C.isLeapYear(1900), false);
  assert.equal(C.isLeapYear(2000), true);
});

test("parseDate: 正しい日付だけを受け付ける", () => {
  assert.deepEqual(C.parseDate("2024-02-29"), { year: 2024, month: 2, day: 29 });
  assert.equal(C.parseDate("2023-02-29"), null);
  assert.equal(C.parseDate("2024-13-01"), null);
  assert.equal(C.parseDate("2024-04-31"), null);
  assert.equal(C.parseDate("2024-1-01"), null);
  assert.equal(C.parseDate("abc"), null);
  assert.equal(C.parseDate(""), null);
  assert.equal(C.parseDate(null), null);
  assert.equal(C.parseDate(20240101), null);
});

test("nextAnniversary: 今日が誕生日なら 0日", () => {
  const n = C.nextAnniversary(md("2000-12-08"), d(2026, 12, 8));
  assert.equal(n.days, 0);
  assert.equal(n.age, 26);
  assert.equal(ymd(n.date), "2026-12-08");
});

test("nextAnniversary: 今年の分が過ぎていれば翌年", () => {
  const n = C.nextAnniversary(md("2000-12-07"), d(2026, 12, 8));
  assert.equal(ymd(n.date), "2027-12-07");
  assert.equal(n.days, 364);
  assert.equal(n.age, 27);
});

test("nextAnniversary: 年をまたぐ", () => {
  const n = C.nextAnniversary(md("1990-01-01"), d(2026, 12, 31));
  assert.equal(n.days, 1);
  assert.equal(ymd(n.date), "2027-01-01");
});

test("nextAnniversary: 2/29生まれはうるう年以外 2/28", () => {
  const birth = md("2004-02-29");
  const a = C.nextAnniversary(birth, d(2027, 1, 10));
  assert.equal(ymd(a.date), "2027-02-28");
  assert.equal(a.shifted, true);

  const b = C.nextAnniversary(birth, d(2028, 1, 10));
  assert.equal(ymd(b.date), "2028-02-29");
  assert.equal(b.shifted, false);

  const c = C.nextAnniversary(birth, d(2027, 2, 28));
  assert.equal(c.days, 0);

  const e = C.nextAnniversary(birth, d(2027, 3, 1));
  assert.equal(ymd(e.date), "2028-02-29");
  assert.equal(e.days, 365);
});

test("nextAnniversary: 命日は亡くなった翌年から数える", () => {
  const death = md("2026-12-08");
  const n = C.nextAnniversary(death, d(2026, 12, 8), death.year + 1);
  assert.equal(ymd(n.date), "2027-12-08");
  assert.equal(n.days, 365);
  assert.equal(n.year - death.year, 1);

  const old = md("2020-05-01");
  const o = C.nextAnniversary(old, d(2026, 12, 8), old.year + 1);
  assert.equal(ymd(o.date), "2027-05-01");
  assert.equal(o.year - old.year, 7);
});

test("ageAt: 亡くなったときの満年齢", () => {
  assert.equal(C.ageAt(md("2000-05-10"), md("2020-05-09")), 19);
  assert.equal(C.ageAt(md("2000-05-10"), md("2020-05-10")), 20);
  assert.equal(C.ageAt(md("2000-05-10"), md("2000-05-10")), 0);
  assert.equal(C.ageAt(md("2004-02-29"), md("2005-02-28")), 1);
  assert.equal(C.ageAt(md("2004-02-29"), md("2005-02-27")), 0);
  assert.equal(C.ageAt(md("2004-02-29"), md("2008-02-28")), 3);
});

test("shiftNote: ずらす年を表示する（来年の 2/28 でも「今年は」と出さない）", () => {
  const birth = md("2004-02-29");
  const next = C.nextAnniversary(birth, d(2026, 12, 8));
  assert.equal(C.shiftNote(next, null), "（2027年は2月28日に表示）");

  const leap = C.nextAnniversary(birth, d(2027, 12, 8));
  assert.equal(C.shiftNote(leap, null), "");

  const normal = C.nextAnniversary(md("2000-05-10"), d(2026, 12, 8));
  assert.equal(C.shiftNote(normal, null), "");

  // 誕生日と命日が両方 2/29 で、同じ年にずれる場合は1回だけ
  const death = md("2020-02-29");
  const nd = C.nextAnniversary(death, d(2026, 12, 8), death.year + 1);
  assert.equal(C.shiftNote(next, nd), "（2027年は2月28日に表示）");
});

const BASE = d(2026, 12, 8);
const ok = (input) => {
  const r = C.validateEntry(input, BASE);
  assert.equal(r.error, undefined, r.error && r.error.message);
  return r.entry;
};
const ng = (input) => {
  const r = C.validateEntry(input, BASE);
  assert.ok(r.error, "エラーになるはず");
  return r.error;
};

test("validateEntry: 通常の登録", () => {
  const e = ok({ name: "  山田  ", birth: "2000-05-10", death: "", kind: "human", kindLabel: "x" });
  assert.equal(e.name, "山田");
  assert.equal(e.kind, "human");
  assert.equal("death" in e, false);
  assert.equal("kindLabel" in e, false);
  assert.match(e.id, /^[0-9A-Za-z_-]+$/);
});

test("validateEntry: 命日は誕生日と同じ日を許し、前の日は弾く", () => {
  ok({ name: "a", birth: "2020-01-01", death: "2020-01-01", kind: "human" });
  const err = ng({ name: "a", birth: "2020-01-02", death: "2020-01-01", kind: "human" });
  assert.equal(err.field, "death");
  assert.equal(err.message, "命日は誕生日以降の日付にしてください。");
});

test("validateEntry: 入力の不備", () => {
  assert.equal(ng({ name: " ", birth: "2000-01-01" }).field, "name");
  assert.equal(ng({ name: "あ".repeat(41), birth: "2000-01-01" }).field, "name");
  ok({ name: "あ".repeat(40), birth: "2000-01-01" });
  assert.equal(ng({ name: 123, birth: "2000-01-01" }).field, "name");
  assert.equal(ng({ name: "a", birth: "2000-02-30" }).field, "birth");
  assert.equal(ng({ name: "a", birth: "1899-12-31" }).field, "birth");
  assert.equal(ng({ name: "a", birth: "2026-12-09" }).message, "未来の日付は登録できません。");
  ok({ name: "a", birth: "2026-12-08" });
  assert.equal(ng({ name: "a", birth: "2000-01-01", death: "2026-12-09" }).field, "death");
  assert.equal(ng({ name: "a", birth: "2000-01-01", death: "bad" }).field, "death");
  assert.equal(ng({ name: "a", birth: "2000-01-01", kind: "other", kindLabel: " " }).field, "kindOther");
  assert.equal(ng({ name: "a", birth: "2000-01-01", kind: "other", kindLabel: "あ".repeat(11) }).field, "kindOther");
  assert.equal(ng(null).field, "");
  assert.equal(ng([]).field, "");
});

test("validateEntry: 種別・ID・余計なプロパティ", () => {
  const other = ok({ name: "a", birth: "2000-01-01", kind: "other", kindLabel: " 猫 " });
  assert.equal(other.kindLabel, "猫");
  assert.equal(ok({ name: "a", birth: "2000-01-01", kind: "dragon" }).kind, "human");
  assert.equal(ok({ id: "123-abc", name: "a", birth: "2000-01-01" }).id, "123-abc");
  assert.notEqual(ok({ id: "<img>", name: "a", birth: "2000-01-01" }).id, "<img>");

  const polluted = JSON.parse('{"name":"a","birth":"2000-01-01","__proto__":{"x":1},"extra":"y"}');
  const e = ok(polluted);
  assert.deepEqual(Object.keys(e).sort(), ["birth", "id", "kind", "name"]);
  assert.equal(({}).x, undefined);
});

test("parseBackup: 書き出した形式と、配列だけの形式を読める", () => {
  const entries = [
    { id: "1-a", name: "山田", birth: "2000-05-10", kind: "human" },
    { id: "2-b", name: "ポチ", birth: "2015-03-01", death: "2025-08-01", kind: "pet" }
  ];
  const wrapped = JSON.stringify(C.buildBackup(entries, new Date("2026-12-08T00:00:00Z")));
  const a = C.parseBackup(wrapped, BASE);
  assert.equal(a.entries.length, 2);
  assert.equal(a.skipped, 0);
  assert.deepEqual(a.entries[1], entries[1]);

  const b = C.parseBackup(JSON.stringify(entries), BASE);
  assert.equal(b.entries.length, 2);
});

test("parseBackup: 不正なエントリは数えて飛ばす", () => {
  const list = [
    { id: "1-a", name: "ok", birth: "2000-01-01" },
    { id: "2-b", name: "", birth: "2000-01-01" },
    { id: "3-c", name: "bad date", birth: "2000-02-30" },
    "string",
    null,
    { id: "1-a", name: "dup id", birth: "2001-01-01" }
  ];
  const r = C.parseBackup(JSON.stringify(list), BASE);
  assert.equal(r.skipped, 4);
  assert.equal(r.entries.length, 2);
  assert.equal(r.entries[0].id, "1-a");
  assert.notEqual(r.entries[1].id, "1-a");
});

test("parseBackup: ファイルごと読めないときは例外", () => {
  assert.throws(() => C.parseBackup("{not json", BASE), /JSON/);
  assert.throws(() => C.parseBackup('{"foo":[]}', BASE), /バックアップファイルではありません/);
  assert.throws(() => C.parseBackup("null", BASE), /バックアップファイルではありません/);
  assert.throws(() => C.parseBackup("x".repeat(1000001), BASE), /大きすぎ/);
  const many = JSON.stringify(Array.from({ length: 5001 }, () => ({})));
  assert.throws(() => C.parseBackup(many, BASE), /件数が多すぎ/);
});

test("mergeEntries: 同じIDは上書き、新しいIDは末尾に追加", () => {
  const existing = [
    { id: "1", name: "a" },
    { id: "2", name: "b" },
    { bogus: true }
  ];
  const incoming = [{ id: "2", name: "B" }, { id: "3", name: "c" }];
  const r = C.mergeEntries(existing, incoming);
  assert.equal(r.added, 1);
  assert.equal(r.updated, 1);
  assert.deepEqual(r.entries.map((e) => e.name || null), ["a", "B", null, "c"]);
  assert.equal(existing[1].name, "b"); // 元の配列は変えない
});
