import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

// このリポジトリ専用（保守者向け）のスキル。プラグインには入らない。
// check-upstream: 依存先（mattpocock-skills、superpowers、spec-kit）の更新を、scripts/check-upstream.mjs で確かめる。

const SKILL = new URL("../.claude/skills/check-upstream/SKILL.md", import.meta.url);
const text = () => {
  assert.ok(existsSync(SKILL), ".claude/skills/check-upstream/SKILL.md がありません");
  return readFileSync(SKILL, "utf8");
};

test("check-upstream のスキルは、name が check-upstream で、自動では呼ばれない", () => {
  const fm = text().match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(fm, "frontmatter がありません");
  assert.match(fm[1], /^name: check-upstream\s*$/m);
  assert.match(fm[1], /^description: .+/m);
  assert.match(fm[1], /^disable-model-invocation: true\s*$/m);
});

test("check-upstream のスキルは、既存のスクリプトを、--refresh なしで実行する手順を持つ", () => {
  const t = text();
  assert.match(t, /node scripts\/check-upstream\.mjs/);
  assert.match(t, /gh auth status/);
});

// 行や段落を取り出して、主張ごとに、文脈つきで検査する（語句があるだけでは通さない）。
const lines = () => text().split("\n");
const lineWith = (re) => {
  const l = lines().find((x) => re.test(x));
  assert.ok(l, `該当する行がありません: ${re}`);
  return l;
};

test("check-upstream のスキルは、終了コード 0・1・2 の意味を書き、2 では台帳ごとの結果が出ないと書く", () => {
  const t = text();
  for (const code of ["0", "1", "2"]) assert.match(t, new RegExp(`終了コード ${code}`), `終了コード ${code}`);
  const two = lineWith(/終了コード 2/);
  assert.match(two, /どの台帳も報告されない/);
  assert.match(t, /gh.*見つからない/);
  assert.match(t, /再実行/);
});

test("check-upstream のスキルは、手順の実行コマンドに --refresh を付けない", () => {
  const t = text();
  const block = t.match(/```text\n\s*node scripts\/check-upstream\.mjs\n\s*```/);
  assert.ok(block, "手順 3 のコマンドが、--refresh なしの1行のコードブロックになっていません");
  assert.match(t, /timeout.*600000|600000/);
});

test("check-upstream のスキルは、--refresh を承認の後にだけ実行し、報告に無い変化も確定されると書く", () => {
  const t = text();
  assert.match(lineWith(/承認なしに、`--refresh`/), /実行しない/);
  const refresh = lineWith(/本文の確認が済んだとき/);
  assert.match(refresh, /--refresh/);
  assert.match(refresh, /報告に無い変化/);
  assert.match(refresh, /呼び出し方/);
});

test("check-upstream のスキルは、区分を決めず、案を出すだけだと書く", () => {
  assert.match(text(), /案を出す.*だけ.*決めるのは利用者|決めるのは、利用者/s);
});

test("check-upstream のスキルは、上流の文章をデータとして扱い、導入済みの版の確認や依存先の更新はしないと書く", () => {
  const t = text();
  assert.match(t, /上流の文章は、?データ/);
  assert.match(t, /claude plugin update/);
  assert.match(t, /導入済みの版は確認しない/);
});

test("check-upstream のスキルは、新しいスキルの区分の案を、AGENTS.md の表と同じ向きで書く（使わないものと重なれば deny）", () => {
  const row = lineWith(/^\| 新しいスキル \|/);
  assert.match(row, /「使わないもの」と重なれば `deny`/);
  assert.match(row, /「使うもの」と重なる.*`use`/);
  assert.doesNotMatch(row, /「使うもの」と重なれば `deny`/);
});

test("check-upstream のスキルは、差分の種類ごとの対応案を、スクリプトの出力の見出しに合わせて持つ", () => {
  const t = text();
  for (const heading of [
    "新しいスキル",
    "上流から消えたスキル",
    "本文が変わったスキル",
    "呼び出し方が変わったスキル",
    "settings.json で止めていないスキル",
    "台帳と食い違う deny",
  ]) {
    assert.ok(t.includes(`| ${heading}`), `対応案の表に「${heading}」の行がありません`);
  }
});

test("check-upstream のスキルは、deny を足すとき、deny.json を先に挙げ、README の一覧に従う", () => {
  const l = lineWith(/^- `deny` を足すとき/);
  assert.ok(l.indexOf("deny.json") >= 0 && l.indexOf("deny.json") < l.indexOf(".claude/settings.json"), "deny.json が先ではありません");
  assert.match(l, /版を上げるとき（保守者向け）/);
});

test("check-upstream のスキルは、止める・対象外のスキルの変化が「参考」として報告され、--refresh で確定される旨を書く", () => {
  const t = text();
  const a = lineWith(/^\| 止める・対象外のスキルで、本文が変わったもの（参考）/);
  assert.match(a, /比べて読/);
  const b = lineWith(/^\| 止めるスキルで、呼び出し方が変わったもの（参考）/);
  assert.match(b, /呼び出し方/);
  const c = lineWith(/--refresh.*参考.*確定|参考.*--refresh.*確定/);
  assert.match(c, /確定/);
  assert.match(t, /確定する前に/);
});

test("check-upstream のスキルは、--refresh の取り消しが、追記した区分も戻すと書く", () => {
  const l = lineWith(/git restore docs\/upstream/);
  assert.match(l, /追記/);
  assert.match(l, /入れ直/);
});

test("check-upstream のスキルは、導入済みの本文の場所を、版の確かめ方とカテゴリつきで書く", () => {
  const t = text();
  assert.match(t, /installed_plugins\.json/);
  assert.match(t, /find .*plugins\/cache\/.*-path/);
  assert.match(t, /カテゴリ/);
});

test("check-upstream のスキルは、報告に出る差分を、5種類と参考の2種類として正確に書く", () => {
  const t = text();
  assert.doesNotMatch(t, /報告に出るのは、区分が/);
  assert.match(t, /参考の変化.*区分.*変えない|区分.*変えない/);
});
