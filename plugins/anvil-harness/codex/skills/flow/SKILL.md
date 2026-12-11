---
name: anvil-flow
description: anvil-harness の開発フロー（要件定義 → DDD → SDD → TDD → レビュー）を、次に呼ぶスキルの順に案内する。新しい機能の開発を始めるとき、「次は何をすればいい?」と聞かれたとき、どの工程か分からなくなったときに使う。
---

# 開発フローの案内

機能ごとに、次の順で進める。いま何を終えたかをユーザーに確認し、次の1つを案内する。
スキルは `$スキル名` で呼ぶ。担当と、使ってはいけないスキルは、プロジェクトの `AGENTS.md` の「開発フロー」に従う。

## プロジェクトの最初に1回だけ

0. `$speckit-constitution` — 変わらない原則（用語は `GLOSSARY.md` に従う、テストファースト、工程の順序）を憲法にする。

## 機能ごとに繰り返す

1. `$grill-with-docs` — 計画を尋問し、`GLOSSARY.md` と ADR を作る。
2. `$speckit-specify` — 手順1で決まった内容の要約と、`GLOSSARY.md`・ADR のパスを渡して、`spec.md` を作る。
3. `$speckit-clarify`（任意）— 曖昧な点を解消する。`plan` の前に行う。
4. `$speckit-plan` — 実装計画を作る。
5. `$speckit-checklist`（任意）— 要件の完全性を確認する。`plan` の後に行う。
6. `$speckit-tasks` — `tasks.md` を作る。
7. `$speckit-analyze`（任意）— 成果物の整合性を点検する。実装の前に行う。
8. `$speckit-github-taskstoissues`（任意、GitHub のみ）— タスクを Issue にする。
9. `test-driven-development`（superpowers）— `tasks.md` のタスクを、テストを先に書いて実装する。
10. `$speckit-converge` — 実装と仕様・計画・タスクを突き合わせる。`tasks.md` に追記があれば、手順9に戻る。
11. `requesting-code-review`（superpowers）— レビューに出す。
12. `$improve-codebase-architecture`（任意）— 機能がまとまったあと、設計の見直し候補を HTML レポートで出す。直すと決めたら、`tasks.md` に追記して手順9に戻る（手順11のレビューも再度行う）。
13. `$retro`（任意）— セッションを振り返り、AGENTS.md や自動チェックなど、エージェントの環境の改善案を出す。反映はユーザーの承認後。

## 案内のしかた

- 案内するのは、次の1つだけにする。前の工程の成果物が見当たらないときは、その工程に戻る。
- `.specify/` がないときは、`$anvil-setup` を先に実行するよう案内する。
