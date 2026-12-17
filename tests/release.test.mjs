import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseChangelog } from "../plugins/anvil-harness/scripts/lib/update.mjs";

// 保守者向けの検査。版を上げるときの書き忘れを、公開の前に検出する。
// 契約: specs/001-check-update-skill/contracts/changelog-format.md

const PLUGIN_JSONS = [
  "plugins/anvil-harness/.claude-plugin/plugin.json",
  "plugins/anvil-harness/.codex-plugin/plugin.json",
  ".antigravity-plugin/plugin.json",
];
const CHANGELOG = "plugins/anvil-harness/CHANGELOG.md";

// 既知の版。版を上げるときに、保守者が足す。それぞれが、変更履歴の項目を持たなければならない。
const KNOWN_VERSIONS = ["0.1.0", "0.2.0", "0.3.0", "0.4.0", "0.5.0", "0.6.0"];

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const versions = () =>
  PLUGIN_JSONS.map((p) => ({ path: p, version: JSON.parse(read(p)).version }));

test("3つのプラグイン定義の version が、すべて同じ", () => {
  const v = versions();
  const distinct = new Set(v.map((x) => x.version));
  assert.equal(
    distinct.size,
    1,
    `プラグイン定義の版がそろっていません: ${v.map((x) => `${x.path}=${x.version}`).join(", ")}`,
  );
});

test("プラグイン定義の version が、変更履歴の最新の版と同じ", () => {
  const { entries } = parseChangelog(read(CHANGELOG));
  assert.ok(entries.length > 0, "変更履歴に項目がありません");
  assert.equal(
    versions()[0].version,
    entries[0].version.text,
    `変更履歴の先頭の版（${entries[0].version.text}）と、プラグイン定義の版が違います。版を上げたら、CHANGELOG.md に項目を足してください`,
  );
});

test("変更履歴に、読み取れない版が無い", () => {
  const { unreadable } = parseChangelog(read(CHANGELOG));
  assert.deepEqual(
    unreadable,
    [],
    `読み取れない版があります: ${unreadable.map((u) => `${u.heading}（${u.reason}）`).join("; ")}`,
  );
});

test("変更履歴に、同じ版が2つ無い", () => {
  const { entries } = parseChangelog(read(CHANGELOG));
  const seen = new Set();
  for (const e of entries) {
    assert.ok(!seen.has(e.version.text), `版 ${e.version.text} が重複しています`);
    seen.add(e.version.text);
  }
});

test("変更履歴の版が、新しい順に並んでいる", () => {
  const { entries } = parseChangelog(read(CHANGELOG));
  for (let i = 1; i < entries.length; i++) {
    const a = entries[i - 1].version.parts;
    const b = entries[i].version.parts;
    const newer = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    assert.ok(
      newer > 0,
      `${entries[i - 1].version.text} の次に ${entries[i].version.text} があります。新しい順に並べてください`,
    );
  }
});

test("既知の版のすべてが、変更履歴に項目を持つ", () => {
  const { entries } = parseChangelog(read(CHANGELOG));
  const have = new Set(entries.map((e) => e.version.text));
  for (const v of KNOWN_VERSIONS) {
    assert.ok(have.has(v), `版 ${v} の項目が、変更履歴にありません`);
  }
});

// ---- deny.json（contracts/deny-list-format.md） ----

const DENY_JSON = "plugins/anvil-harness/skills/setup/deny.json";
const SETUP_SKILL = "plugins/anvil-harness/skills/setup/SKILL.md";
const CODEX_SETUP = "plugins/anvil-harness/codex/skills/setup/SKILL.md";
const denyList = () => JSON.parse(read(DENY_JSON));

test("deny.json は、書式に合う文字列の配列で、重複が無い", () => {
  const list = denyList();
  assert.ok(Array.isArray(list) && list.length > 0, "配列ではない、または空です");
  for (const x of list) {
    assert.equal(typeof x, "string", `文字列ではない要素: ${JSON.stringify(x)}`);
    assert.match(x, /^Skill\([a-z0-9-]+(:[a-z0-9-]+)?\)$/, `書式に合いません: ${x}`);
  }
  assert.equal(new Set(list).size, list.length, "重複があります");
});

test("deny.json の名前の集合が、Codex 用 setup の [[skills.config]] の name の集合と一致する", () => {
  const fromDeny = new Set(denyList().map((x) => x.slice("Skill(".length, -1).split(":").pop()));
  const fromCodex = new Set(
    [...read(CODEX_SETUP).matchAll(/\[\[skills\.config\]\]\s*\r?\nname = "([^"]+)"/g)].map((m) => m[1]),
  );
  assert.deepEqual([...fromDeny].sort(), [...fromCodex].sort());
});

test("setup の SKILL.md は deny.json を参照し、本文に一覧を持たない", () => {
  const text = read(SETUP_SKILL);
  assert.match(text, /deny\.json/);
  assert.doesNotMatch(text, /"Skill\(/, "本文に、止める対象の一覧が残っています");
});

// ---- このリポジトリ自身の止める設定との関係（2回目のコードレビュー 指摘2） ----

// 導入先に入れるが、このリポジトリ自身の .claude/settings.json には無いもの。
// 理由: speckit-taskstoissues は非推奨の旧コマンドで、このリポジトリには入っていない（後継は github 拡張の speckit-github-taskstoissues）。
//       上流の台帳（docs/upstream/spec-kit.json）にも項目がないので、settings.json に足すと scripts/check-upstream.mjs が食い違いと報告する。
const DENY_ONLY_FOR_TARGETS = ["Skill(speckit-taskstoissues)"];

test("deny.json は、このリポジトリの .claude/settings.json の deny を含み、差は決めた例外だけである", () => {
  const own = JSON.parse(read(".claude/settings.json")).permissions.deny.filter((x) => x.startsWith("Skill("));
  const list = denyList();
  for (const x of own) assert.ok(list.includes(x), `deny.json にありません: ${x}`);
  const onlyInDenyJson = list.filter((x) => !own.includes(x));
  assert.deepEqual(onlyInDenyJson.sort(), [...DENY_ONLY_FOR_TARGETS].sort());
});
