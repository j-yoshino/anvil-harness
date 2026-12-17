# Changelog

anvil-harness の変更履歴です。`/anvil-harness:check-update` が、この書式を読んで、導入済みの版から最新の版までの変更を示します。
版を上げるときは、先頭に項目を足してください（3つの `plugin.json` の `version` と、最新の版をそろえます。`tests/release.test.mjs` が検査します）。
書式は `specs/001-check-update-skill/contracts/changelog-format.md` に従います。

## 0.6.0 (2026-12-16)

- 更新確認のスキル `/anvil-harness:check-update` を追加した（Claude Code 用）。導入済みの版と最新の版を比べ、変更の一覧、導入先への影響（`setup` の再実行の要否、足りない止める設定）、更新の手順を示す。読むだけで、導入先は変更しない
- この変更履歴（`CHANGELOG.md`）を追加した。版を上げたときの書き忘れは、テストで検出する
- `setup` が止める対象の一覧を `skills/setup/deny.json` に切り出した。`setup` と更新確認が、同じ一覧を読む。あわせて、spec-kit の更新で上流から無くなった `Skill(speckit-taskstoissues)` を、一覧から外した（Codex 用の `setup` も同じ）

setup の再実行: 要らない

## 0.5.0 (2026-12-12)

- 上流（mattpocock-skills、superpowers、spec-kit）の全スキル・コマンドを分類する台帳を追加した（`docs/upstream/`）。リポジトリ側の保守用で、導入先には配られない
- 台帳と上流の差分を確認する `scripts/check-upstream.mjs` を追加した（同上）
- 止める対象に `mattpocock-skills:pr`（PR 本文を省略しない方針と食い違う）と `mattpocock-skills:wayfinder`（SDD と重なる）を足した

setup の再実行: 要る
理由: 止める対象に `Skill(mattpocock-skills:pr)` と `Skill(mattpocock-skills:wayfinder)` が増えたため

## 0.4.0 (2026-12-12)

- 出力スタイルだけを担当していた `i-have-adhd` を、依存から外した（Claude Code 用の `plugin.json` の `dependencies` から削除）
- Codex 用・Antigravity 用の `setup` で、依存プラグインの確認を3つから2つにした
- `AGENTS.md` などから、`i-have-adhd` の担当に関する記述を削除した。「簡潔にしてはいけないもの」の節は残し、前提を「返答を簡潔にする指示（個人設定など）」に言い換えた
- すでに導入した `i-have-adhd` は、自動では削除されない（不要なら、利用者が自分で外す）

setup の再実行: 要らない

## 0.3.0 (2026-12-12)

- 開発フローに、レビューの後の任意の「仕上げ」の工程を追加した。`mattpocock-skills:improve-codebase-architecture` と `mattpocock-skills:retro` を、必要と判断したときだけ呼ぶ
- 各 `flow` スキル（Claude Code、Codex、Antigravity）に、手順12・13を追加した
- どちらも内部で `grilling` と `domain-modeling` を呼ぶため、この2つは止める対象に入れない旨を明記した

setup の再実行: 要らない

## 0.2.0 (2026-11-29)

- 不具合修正のフロー（`systematic-debugging` → `test-driven-development` → `requesting-code-review`）を追加した

setup の再実行: 要らない

## 0.1.0 (2026-11-29)

- 初回リリース

setup の再実行: 要らない
