# 契約: 止める対象の一覧（deny.json）

**場所**: `plugins/anvil-harness/skills/setup/deny.json`
**読み手**: `setup` スキル（導入先の `permissions.deny` に足す）、更新確認（導入先の不足を調べる）、テスト
**書き手**: 止める対象を増減する保守者

## 書式

```json
[
  "Skill(superpowers:brainstorming)",
  "Skill(mattpocock-skills:tdd)"
]
```

## 規則

- JSON の配列。要素は、すべて文字列。
- 各要素は、正規表現 `^Skill\([a-z0-9-]+(:[a-z0-9-]+)?\)$` に合う。
  - `Skill(<プラグイン>:<スキル>)`: プラグインのスキル
  - `Skill(<スキル>)`: プロジェクトのスキル（spec-kit のもの。現在、この形の要素は無い）
- 重複を持たない。
- 並び順は、`setup` の `SKILL.md` に、これまで書かれていた順を保つ（superpowers、mattpocock-skills、spec-kit の順）。順序に意味は無いが、差分を小さくするため。

## `setup` の `SKILL.md` との関係（spec FR-013）

- `setup` の `SKILL.md` は、本文に一覧を書かず、`${CLAUDE_PLUGIN_ROOT}/skills/setup/deny.json` を読んで、その内容を `permissions.deny` に足す、と書く。
- 既存の設定は消さず、足りないものだけを足す、という規則は変えない。

## Codex 用との一致（憲法「配布物の制約」）

Codex 用 `setup` の `[[skills.config]]` の `name = "..."` は、接頭辞を持たない。次の対応で、名前の集合が一致することを、テストで検査する。

| `deny.json` の要素 | Codex 用の `name` |
|--------------------|-------------------|
| `Skill(superpowers:brainstorming)` | `brainstorming` |
| `Skill(mattpocock-skills:tdd)` | `tdd` |

（`Skill(` と `)` を外し、`:` があれば、その後ろだけを取る。）

## 最初の内容

この機能で切り出すときは、現在の `setup` の `SKILL.md` に書かれた13件を、順序も含めて、そのまま移した。そのあと、spec-kit の更新で上流から無くなった `Skill(speckit-taskstoissues)` を外し、12件にした（実装後の変更。このリポジトリ自身の `.claude/settings.json` の deny と同じ集合）。
