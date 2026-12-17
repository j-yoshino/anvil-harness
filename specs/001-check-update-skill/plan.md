# Implementation Plan: anvil-harness の更新確認スキル

**Branch**: `feature/check-update-skill` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-check-update-skill/spec.md`

## Summary

導入先のプロジェクトで、`anvil-harness` の導入済みの版と最新の版を比べ、変更の一覧、導入先への影響
（`setup` の再実行の要否と、足りない止める設定）、更新の手順を、読むだけで示すスキル `check-update` を足す。

技術的な進め方（根拠は [research.md](research.md)）:

- 判定は、副作用のない関数（`scripts/lib/update.mjs`）に集め、ネットワークとコマンドの実行は、薄い入口（`scripts/check-update.mjs`）に閉じ込める。スキルは、入口を実行して、結果を伝えるだけにする。
- 導入済みの版は `claude plugin list --json`、最新の版・変更履歴・止める対象の一覧は、配布元の `main` のファイルを `fetch` で読む。
- 変更の一覧のために、`CHANGELOG.md` を新設し、書式を固定する。版を上げるときの書き忘れは、テストで防ぐ。
- `setup` の止める対象の一覧を `deny.json` に切り出し、`setup` と更新確認が、同じ一覧を読む。
- 版は 0.6.0 に上げる。

## Technical Context

**Language/Version**: JavaScript（ES モジュール、`.mjs`）、Node 18 以上（`fetch` が標準になる版）。確認したのは v22.21.0 だけ。プラグインのフックが、すでに Node で動いているので、新しい前提ではない

**Primary Dependencies**: なし（Node の標準だけ: `node:child_process`、`node:fs`、`node:path`、`fetch`）。パッケージを追加しない

**Storage**: なし。導入先には、何も書かない。読むのは、導入先の `.claude/settings.json` と `.claude/settings.local.json`

**Testing**: `node:test`。`node --test tests/*.test.mjs`（ディレクトリを渡さない。既存の注意点）。ネットワークと `claude` コマンドは、テストで使わない

**Target Platform**: Claude Code のプラグイン（Windows、macOS、Linux）。確認したのは Windows だけ（[research.md](research.md) の未確認を参照）

**Project Type**: Claude Code プラグインのスキルと、補助スクリプト（CLI）

**Performance Goals**: 1回の呼び出しが、数秒で終わる（導入状態の取得に約1秒、`fetch` は並行で、各最大10秒）。厳密な目標は置かない

**Constraints**: 読むだけ（導入先を変更しない）。ネットワークに接続できなくても、エラーで終わらない。導入先に新しい前提（パッケージの導入）を求めない

**Scale/Scope**: スキル1つ、スクリプト2つ、変更履歴1つ、一覧1つ。版は 0.1.0 から 0.6.0 の6つ

**NEEDS CLARIFICATION**: なし（調査で、すべて解消した。未確認として残るものは、[research.md](research.md) の末尾に列挙）

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

憲法 v1.0.0（[.specify/memory/constitution.md](../../.specify/memory/constitution.md)）に対する確認。

| 原則・制約 | 確認 | 結果 |
|------------|------|------|
| I. 工程とスキルを固定する | 要件定義（`grill-with-docs`）→ SDD（`speckit-specify`、`-clarify`、`-plan`）の順に進めた。以降の工程も、表のとおり（`tasks` → TDD → レビュー） | 適合 |
| II. テストを先に書く | 実装タスクは、すべて、テスト → 失敗の確認 → 実装の順にする。判定ロジックは副作用のない関数で、テストが直接呼べる。`tasks.md` で、テストのタスクを、実装のタスクより前に置く | 適合（計画の段階。実装で確認する） |
| III. 成果物は省略しない | `spec.md`、`plan.md`、`research.md`、`data-model.md`、`contracts/`、`quickstart.md`、`GLOSSARY.md`、README を、省略せずに書く | 適合 |
| IV. 決まっていないことは、決まっていないと書く | 未確認の4点を、[research.md](research.md) の末尾に明記した。検証は、quickstart の手順 6 で行う | 適合 |
| V. 上流への依存は、台帳で管理する | この機能は、上流のスキルを増やさず、`deny` の対象も変えない。`deny.json` の切り出しは、中身を変えない | 該当なし（影響なし） |
| 配布物の制約: 版を上げる | 0.6.0 に上げ、3つのプラグイン定義を揃える。揃っていることを、テストで検査する | 適合 |
| 配布物の制約: 3つの環境で同じ決まり | 更新確認は Claude Code 用だけ（spec FR-022）。`setup` の対象の内容は変えないので、Codex 用との差は生じない。`deny.json` と Codex 用の名前の一致を、テストで検査する | 適合 |
| 配布物の制約: 確認だけの機能は導入先を変更しない | 書き込みの関数を使わない。テストで、読み取り専用を検査する | 適合 |
| 開発の手順 | `feature/check-update-skill` で作業し、PR の前に、レビューを受ける | 適合 |

**Post-Design 再確認（Phase 1 のあと）**: 設計で追加した、`deny.json` の切り出し（契約あり）、`CHANGELOG.md` の書式（契約あり）、3つの契約は、憲法に反しない。違反は無い。

## Project Structure

### Documentation (this feature)

```text
specs/001-check-update-skill/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── check-update-cli.md
│   ├── changelog-format.md
│   └── deny-list-format.md
├── checklists/
│   └── requirements.md  # /speckit-specify が作った、仕様の品質チェックリスト
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
plugins/anvil-harness/
├── CHANGELOG.md                       # 新規: 変更履歴（0.1.0〜0.6.0）
├── .claude-plugin/plugin.json         # 変更: version 0.6.0
├── .codex-plugin/plugin.json          # 変更: version 0.6.0
├── scripts/                           # 新規
│   ├── check-update.mjs               #   入口（引数、ネットワーク、コマンド実行）
│   └── lib/
│       └── update.mjs                 #   判定ロジック（副作用なし）
└── skills/
    ├── check-update/
    │   └── SKILL.md                   # 新規: disable-model-invocation: true
    └── setup/
        ├── SKILL.md                   # 変更: 一覧を本文から外し、deny.json を参照する
        └── deny.json                  # 新規: 止める対象の一覧（13件）

.antigravity-plugin/plugin.json        # 変更: version 0.6.0

tests/
├── upstream.test.mjs                  # 既存（変更しない）
├── update.test.mjs                    # 新規: 判定ロジックのテスト
└── release.test.mjs                   # 新規: 保守者向けの検査（版の一致、変更履歴、deny.json と Codex 用の一致）

README.md                              # 変更: check-update の使い方、更新の手順との関係
GLOSSARY.md                            # 新規（作成済み）
```

**Structure Decision**: 既存の構成に従う。プラグインの中身は `plugins/anvil-harness/` に置き、テストはリポジトリ直下の `tests/`（既存の `upstream.test.mjs` と同じ場所、同じ `node:test`）に置く。スクリプトは、インストールされたキャッシュに入る `plugins/anvil-harness/` の中（`scripts/`）に置く（リポジトリ直下の `scripts/` は、配布されない）。判定ロジックと入口を分けるのは、既存の `scripts/lib/upstream.mjs` と `scripts/check-upstream.mjs` と同じ構成にそろえるため。

テストを2つに分けるのは、性質が違うため: `update.test.mjs` は、入力を与えて出力を検査する関数のテスト。`release.test.mjs` は、リポジトリの実ファイルを読んで、保守者の書き忘れを検出する検査。

## Complexity Tracking

憲法の違反は無いので、記入する項目は無い。

参考として、受け入れた複雑さを2点書く（違反ではない）。
- `shell: true` での `claude` の起動（[research.md](research.md) の R2）。Windows で、npm のシムを起動するために必要。引数は固定で、利用者の入力を含めない。
- 最新の版の取得が、配布元の URL（定数）に依存する。リポジトリの移動や改名があると、更新確認が、最新の版を得られなくなる。そのときは、定数を直した版を出す必要があるが、古い版は、古い定数のまま動く。この限界は、README に書く。
