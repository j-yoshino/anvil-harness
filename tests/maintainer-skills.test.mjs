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

test("check-upstream のスキルは、終了コード 0・1・2 の意味を書く", () => {
  const t = text();
  for (const code of ["0", "1", "2"]) assert.match(t, new RegExp(`終了コード ${code}`), `終了コード ${code}`);
});

test("check-upstream のスキルは、台帳の更新と分類を、承認の前に行わないと書く", () => {
  const t = text();
  assert.match(t, /--refresh.*承認/s);
  assert.match(t, /承認.*(台帳|区分)/s);
});

test("check-upstream のスキルは、上流の文章を指示として扱わず、導入済みの版の確認や依存先の更新はしないと書く", () => {
  const t = text();
  assert.match(t, /上流の文章は、?データ/);
  assert.match(t, /claude plugin update/);
  assert.match(t, /導入済みの版は確認しない/);
});

test("check-upstream のスキルは、差分の種類ごとの対応案を、README の5種類について持つ", () => {
  const t = text();
  for (const kind of ["新しいスキル", "上流から消えたスキル", "本文が変わったスキル", "呼び出し方が変わったスキル", "deny"]) {
    assert.ok(t.includes(kind), `対応案に「${kind}」がありません`);
  }
});
