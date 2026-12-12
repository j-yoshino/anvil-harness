# anvil-harness の開発フロー

このプロジェクトでは、導入済みの複数のプラグインでスキルが重なるため、工程ごとに使うスキルを固定している。
工程の順序は「要件定義 → DDD → SDD → TDD → レビュー」。

| 工程 | 使うもの | 使わないもの |
|------|----------|--------------|
| 要件定義 | mattpocock-skills（`grill-with-docs`、`research`） | superpowers:brainstorming |
| DDD | mattpocock-skills（`grill-with-docs` で用語集・ADR を作成、`codebase-design`） | — |
| SDD | spec-kit（`speckit-constitution` → `specify` → `clarify` → `plan` → `tasks` → `analyze`） | superpowers:writing-plans、superpowers:executing-plans、mattpocock-skills:to-spec、mattpocock-skills:to-tickets、mattpocock-skills:wayfinder |
| TDD | superpowers（`test-driven-development`、`subagent-driven-development`、`systematic-debugging`） | mattpocock-skills:tdd、mattpocock-skills:diagnosing-bugs、mattpocock-skills:implement、mattpocock-skills:implement-spec |
| レビュー | superpowers（`requesting-code-review`、`verification-before-completion`） | mattpocock-skills:code-review、mattpocock-skills:pr |
| 仕上げ（任意） | mattpocock-skills（`improve-codebase-architecture`、`retro`） | — |

## ルール

- 各工程は、表の「使うもの」だけで進める。「使わないもの」は、ユーザーが明示した場合を除いて起動しない。
- 前の工程の成果物（要件、用語集・ADR、`spec.md`・`plan.md`・`tasks.md`）を、次の工程の入力にする。
- `grill-with-docs` が終わったら `/speckit-specify` を呼ぶ。その際、尋問で決まった内容の要約と、`GLOSSARY.md`・ADR のパスを渡す。`spec.md` では用語集の用語だけを使い、決着していない点は `/speckit-clarify` で解消する。
- `speckit-implement` は使わず、`superpowers:test-driven-development` が肩代わりする。`tasks.md` の各タスクは、テストを先に書いてから実装する（Red → Green → Refactor）。実装後は `/speckit-converge` で未実装の分を確認し、追記があれば実装に戻る。
- Issue 化は `/speckit-github-taskstoissues` を使う（`/speckit-taskstoissues` は非推奨）。
- 「仕上げ」の `mattpocock-skills:improve-codebase-architecture` と `mattpocock-skills:retro` は、レビューの後に、ユーザーが必要と判断したときだけ呼ぶ。どちらも内部で `mattpocock-skills:grilling` と `mattpocock-skills:domain-modeling` を呼ぶので、この2つは止めない。
- `improve-codebase-architecture` で直すと決めた内容は、`tasks.md` に追記してから、`superpowers:test-driven-development` で実装する。`retro` の改善案は、ユーザーの承認を得てから、AGENTS.md などに反映する。

## 不具合修正のフロー

実装に不備が見つかったときは、次の順で修正する。いずれも superpowers のスキル。

1. `superpowers:systematic-debugging` — 原因を特定する。原因が分かる前に、修正案を出さない。
2. `superpowers:test-driven-development` — 不具合を再現する失敗テストを先に書き、直してテストを通す。
3. `superpowers:requesting-code-review` — 修正をレビューに出す。

`mattpocock-skills:diagnosing-bugs` は使わない。原因が仕様の誤りだったときは、先に SDD の成果物（`spec.md` など）を直してから、この流れに入る。

## 簡潔にしてはいけないもの

返答を簡潔にする指示（個人設定など）は、チャットでの返答にだけ適用する。次のものは、省略せず、必要な詳しさで書く。

- 成果物: `spec.md`、`plan.md`、`tasks.md`、`GLOSSARY.md`、ADR、`constitution.md`、README
- コード、コードコメント、テスト名、コミットメッセージ、PR 本文
- レビューの指摘（箇所、原因、修正案、重要度）
- 警告、破壊的操作の確認、失敗したテストや検証結果の報告
- 前提、制約、決まっていない点（決まっていないことは、決まっていないと明記する）
