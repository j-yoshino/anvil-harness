---
name: anvil-setup
description: anvil-harness を使うプロジェクトの初期設定を行う。spec-kit の初期化、github 拡張の追加、開発フローの規則を AGENTS.md に追記、重なるスキルの無効化。プラグインを導入した直後や、`.specify/` がないときに、ユーザーが明示的に呼ぶ。
---

# プロジェクトの初期設定（Codex）

Codex のプラグインには、`AGENTS.md` 相当の常時読み込み指示と依存プラグインを同梱できないことを確認できていない。
そのため、このスキルでプロジェクトに設定する。各手順は、実行前にユーザーへ内容を伝える。

## 1. 依存プラグインの確認

次の2つが導入されているか、ユーザーに確認する。足りないものは、導入方法を案内する（自動では導入しない）。

| プラグイン | 導入方法 |
|------------|----------|
| mattpocock-skills | `codex plugin marketplace add mattpocock/skills` の後、`codex plugin add mattpocock-skills@mattpocock` |
| superpowers | `/plugins` で `superpowers` を検索して `Install Plugin` |

## 2. spec-kit の初期化

`specify` コマンドがなければ、`uv tool install specify-cli` を案内する（`uv` は事前に必要）。

```bash
specify init --here --force --non-interactive --integration codex --integration-options="--skills" --script <sh または ps>
```

- OS が Windows なら `--script ps`、それ以外は `--script sh` にする。
- `--non-interactive` を付けないと、選択画面で止まる。
- 完了後、`.specify/` とスキルのファイルができていることを確認する。

## 3. github 拡張の追加（GitHub を使う場合のみ）

```bash
specify extension add github
```

## 4. 開発フローの規則を AGENTS.md に追記

このスキルと同じフォルダの `agents-block.md` の内容を、プロジェクトの `AGENTS.md` の末尾に追記する。
`AGENTS.md` がなければ作る。すでに「# 開発フロー」の節があるときは、重複させずに、差分だけをユーザーに確認して反映する。

## 5. 重なるスキルを無効化する

プロジェクトの `.codex/config.toml` に、次を追加する。既存の設定は消さずに、足りないものだけを足す。
プロジェクトの設定は、trust 済みのプロジェクトでだけ読み込まれる。

```toml
[[skills.config]]
name = "brainstorming"
enabled = false

[[skills.config]]
name = "writing-plans"
enabled = false

[[skills.config]]
name = "executing-plans"
enabled = false

[[skills.config]]
name = "tdd"
enabled = false

[[skills.config]]
name = "code-review"
enabled = false

[[skills.config]]
name = "diagnosing-bugs"
enabled = false

[[skills.config]]
name = "to-spec"
enabled = false

[[skills.config]]
name = "to-tickets"
enabled = false

[[skills.config]]
name = "implement"
enabled = false

[[skills.config]]
name = "implement-spec"
enabled = false

[[skills.config]]
name = "pr"
enabled = false

[[skills.config]]
name = "wayfinder"
enabled = false

[[skills.config]]
name = "speckit-taskstoissues"
enabled = false
```

`name` は同名のスキルすべてに効く。`[[skills.config]]` の書式と、プロジェクトの設定に書けるかは、公式ドキュメントの要約でしか確認できていない。
効かない場合に備えて、手順4の `AGENTS.md` でも、同じスキルを使わないよう指示している。

## 6. 完了の報告

実行したこと、実行しなかったこと、確認できなかったことを、ユーザーに伝える。
次は `$anvil-flow` で手順を案内できる、と伝える。
