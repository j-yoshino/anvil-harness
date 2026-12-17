---

description: "anvil-harness の更新確認スキルの、実装タスク一覧"
---

# Tasks: anvil-harness の更新確認スキル

**Input**: Design documents from `specs/001-check-update-skill/`

**Prerequisites**: [plan.md](plan.md)、[spec.md](spec.md)、[research.md](research.md)、[data-model.md](data-model.md)、[contracts/](contracts/)、[quickstart.md](quickstart.md)

**Tests**: 必須。憲法の原則 II（テストを先に書く、NON-NEGOTIABLE）に従い、すべての実装タスクの前に、失敗するテストを書き、**失敗を確認する**。各テストのタスクは、「失敗を確認する」までを含む。実装のタスクは、「テストが通ることを確認する」までを含む。実行は `node --test tests/*.test.mjs`（ディレクトリを渡さない）。

**Organization**: タスクは、ユーザーストーリーごとにまとめる。実装は `superpowers:test-driven-development` が担う（`speckit-implement` は使わない）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 並行して進められる（別のファイルで、未完了のタスクに依存しない）
- **[Story]**: どのユーザーストーリーのタスクか（US1〜US4）
- 説明に、正確なファイルのパスを含める
- `data-model.md` の制約つきの項目は、`data-model.md` の `Entity.field` として引用する（制約の文章は、ここに複製しない）

## Path Conventions

- 判定ロジック: `plugins/anvil-harness/scripts/lib/update.mjs`
- 入口: `plugins/anvil-harness/scripts/check-update.mjs`
- スキル: `plugins/anvil-harness/skills/check-update/SKILL.md`
- テスト: `tests/update.test.mjs`（判定ロジック）、`tests/release.test.mjs`（保守者向けの検査）

---

## Phase 1: Setup

**Purpose**: 作業の土台を確かめる

- [x] T001 既存のテストが通ることを確かめる。`node --test tests/*.test.mjs` を実行し、39件すべてが成功することを記録する（変更前の基準）
- [x] T002 `.specify/memory/constitution.md` の冒頭にある Sync Impact Report（HTML コメント）を削除する。`speckit-constitution` の手順で、コミットの前に削除するものと決められている。削除後、`**Version**: 1.0.0` の行と、5つの原則が残っていることを確認する

---

## Phase 2: Foundational（すべてのストーリーの前提）

**Purpose**: 版の比較と、変更履歴の読み取り。US1（版の比較）、US2（変更の範囲）、US4（保守者向けの検査）が、すべて使う

**⚠️ CRITICAL**: このフェーズが終わるまで、ユーザーストーリーの作業を始めない

- [x] T003 `tests/update.test.mjs` を新規作成し、`parseVersion` と `compareVersions` のテストを書く。`data-model.md` の `Version.parts` を引用する。次を含める: `0.5.0` を3つの整数にする／`0.10.0` は `0.9.0` より新しい（文字列の比較で誤らない）／`0.6.0-beta`、`1.2`、空文字列は `null`（比べられない）／結果は `older`、`same`、`newer`、`incomparable`。**実行して、関数が無いことによる失敗を確認する**
- [x] T004 `plugins/anvil-harness/scripts/lib/update.mjs` を新規作成し、`parseVersion` と `compareVersions` を実装する。テストが通ることを確認する
- [x] T005 `tests/update.test.mjs` に、`parseChangelog` のテストを足す。`data-model.md` の `ChangelogEntry.version`、`ChangelogEntry.date`、`ChangelogEntry.summary`、`ChangelogEntry.rerun`、`ChangelogEntry.reason` を引用し、[contracts/changelog-format.md](contracts/changelog-format.md) の規則を検査する。次を含める: 正常な2つの版を、新しい順に読む／見出しの形が違う版は `unreadable` で、他の版は読む／要約が無い版は `unreadable`／再実行の行が無い、2つある、書式違いは `unreadable`／「要る」で理由が無いと `unreadable`／「要らない」で理由があると `unreadable`／説明の文章（規則に当たらない行）は無視する／空の入力は、項目も `unreadable` も空。**実行して、失敗を確認する**
- [x] T006 `plugins/anvil-harness/scripts/lib/update.mjs` に `parseChangelog` を実装する。テストが通ることを確認する
- [x] T007 `tests/release.test.mjs` を新規作成し、変更履歴の検査を書く（憲法の原則 II に従い、`CHANGELOG.md` を書く T008 より先に置く）。[contracts/changelog-format.md](contracts/changelog-format.md) の「保守者向けの検査」のとおり、実ファイルを読む: (1) `plugins/anvil-harness/.claude-plugin/plugin.json`、`plugins/anvil-harness/.codex-plugin/plugin.json`、`.antigravity-plugin/plugin.json` の `version` が、すべて同じ／(2) その版が、`CHANGELOG.md` の最新の版（先頭の項目）と同じ／(3) `CHANGELOG.md` に `unreadable` が無い／(4) 同じ版が2つ無い／(5) 版が新しい順に並ぶ／(6) 既知の版の定数（この時点では `0.1.0`〜`0.5.0`）のすべてに、項目がある。どれが違反かが、失敗のメッセージで分かること。**実行して、`CHANGELOG.md` が無いことによる失敗を確認する**。T008 のあとは、すべて通る（spec FR-009、FR-019、FR-020、SC-006、SC-007。User Story 4 の中心だが、`CHANGELOG.md` より先に必要なので、ここに置く）
- [x] T008 `plugins/anvil-harness/CHANGELOG.md` を新規作成し、0.1.0 から 0.5.0 を書き起こす。[contracts/changelog-format.md](contracts/changelog-format.md) の書式に従う。根拠は [research.md](research.md) の R4（コミットと PR の題名、`setup` の `deny` 一覧の件数）。0.1.0 は「初回リリース」の1項目だけ。「`setup` の再実行」は、0.5.0 だけを「要る」（理由: `pr` と `wayfinder` が止める対象に増えた）とし、他は「要らない」。**書く前に、`git show` で、0.1.0 → 0.2.0 の間の `plugins/anvil-harness/skills/setup/SKILL.md` の差分を読み、`deny` 一覧以外の変更が無いこと（research.md の未確認の3番目）を確かめ、結果を research.md の該当箇所に追記する**。書いたあと、`parseChangelog` で読み、`unreadable` が0件で、5つの版がすべて読めることを確認する

**Checkpoint**: 版の比較と変更履歴の読み取りが、テストつきで動く

---

## Phase 3: User Story 1 — 更新があるかを知り、更新の手順を案内される (Priority: P1) 🎯 MVP

**Goal**: 導入済みの版と最新の版を比べ、更新の有無と、スコープに合った更新の手順を示す。導入先は変更しない。取得できなくても、エラーで終わらない。

**Independent Test**: [quickstart.md](quickstart.md) の手順 3（配布元に対して動かす）、4（導入先を想定して動かす）、5（取得できないとき）。および `tests/update.test.mjs` の US1 のテスト。

### Tests for User Story 1（先に書き、失敗を確認する）

- [x] T009 [US1] `tests/update.test.mjs` に、`selectInstalled` のテストを足す。`data-model.md` の `InstalledEntry.id`、`InstalledEntry.version`、`InstalledEntry.scope`、`InstalledEntry.projectPath`、`InstalledEntry.enabled` を引用する。次を含める: 別のプロジェクトの `anvil-harness` を選ばない／`id` の `@` の前だけを見る（マーケットプレイス名が違っても選ぶ。`anvil-harness-other@x` は選ばない）／`local` と `project` の両方があれば `local`／どちらも無く `user` があれば `user`、`managed` は `user` と同じ扱いで、`user` を優先する／すべて無ければ「導入されていません」／パスの比較は、区切り文字の違い、末尾の区切り、Windows の大文字小文字の違いを無視する／無効（`enabled: false`）のエントリも選び、無効であることが分かる。**失敗を確認する**
- [x] T010 [US1] `tests/update.test.mjs` に、「版」と「案内」の節を組み立てる `buildReport` のテストを足す。[contracts/check-update-cli.md](contracts/check-update-cli.md) の「節ごとの出力」の表のうち、次の行を、1行ずつテストにする: 更新あり（導入済みの版、最新の版、「更新があります」、4つの手順）／最新（「最新です」）／導入済みが新しい（更新の案内を出さない）／比べられない／導入されていない／最新の版を得られない（導入済みの版だけ、「確認できませんでした」）／導入済みの版を得られない（最新の版だけ）。更新のコマンドの `--scope` が、選ばれたエントリの `scope`（`local`、`project`、`user`）に合うこと、`managed` では `user` と同じコマンドに、組織の管理下であることの注記が付くこと、マーケットプレイス名が `id` の `@` の後ろから取られること、無効のとき「無効」が併記されることを含める。出力に、4つの見出し「版」「変更の一覧」「導入先への影響」「案内」が、この文言と順序で含まれること（spec FR-023）。節を省略した場合も、見出しは出し、省略の理由を添えること。**失敗を確認する**
- [x] T011 [US1] `tests/update.test.mjs` に、注入した依存を使う `checkUpdate` のテストを足す（ネットワークと `claude` は使わない。依存は、導入状態の取得、`fetch`、ファイルの読み取りの3つを、関数として渡す）。次を含める: 通常（更新あり）／最新の版の取得が失敗（例外を投げる、HTTP エラーを返す）しても、例外にならず、導入済みの版を示す／導入状態の取得が失敗（例外、壊れた JSON、`id` が文字列でない要素）しても、例外にならない／3つの取得のうち1つが失敗しても、他は示される。**失敗を確認する**
- [x] T012 [US1] `tests/update.test.mjs` に、次の3つの検査を足す。(a) 読み取り専用: `plugins/anvil-harness/scripts/check-update.mjs` と `plugins/anvil-harness/scripts/lib/update.mjs` のソースに、書き込み系の関数（`writeFile`、`writeFileSync`、`appendFile`、`mkdir`、`rm`、`unlink`、`rename`、`copyFile`、`createWriteStream`）が、含まれない（spec FR-006、SC-002）。(b) 引数の誤り: `check-update.mjs` を `--project` なしで実行すると、終了コード 2 で、標準エラー出力に使い方が出る。(c) `plugins/anvil-harness/skills/check-update/SKILL.md` の frontmatter に `name: check-update` と `disable-model-invocation: true` がある（spec FR-007、FR-023）。**失敗を確認する**（ファイルが無いため）

### Implementation for User Story 1

- [x] T013 [US1] `plugins/anvil-harness/scripts/lib/update.mjs` に `selectInstalled` を実装する（`data-model.md` の「導入済みの版の選び方」。`InstalledEntry.id`、`InstalledEntry.scope`、`InstalledEntry.projectPath`、`InstalledEntry.enabled` を使う）。T009 が通ることを確認する
- [x] T014 [US1] `plugins/anvil-harness/scripts/lib/update.mjs` に、「版」と「案内」の節を組み立てる `buildReport` を実装する（更新のコマンドの組み立てを含む）。T010 が通ることを確認する。「変更の一覧」と「導入先への影響」の節は、US2、US3 で足す（この時点では出さない）
- [x] T015 [US1] `plugins/anvil-harness/scripts/lib/update.mjs` に `checkUpdate(deps)` を実装する（導入状態と最新の版を取得し、`selectInstalled`、`compareVersions`、`buildReport` を組み合わせ、取得の失敗を結果として扱う）。T011 が通ることを確認する
- [x] T016 [P] [US1] `plugins/anvil-harness/scripts/check-update.mjs` を新規作成する。引数 `--project` の解釈、実際の依存（`spawnSync("claude", ["plugin","list","--json"], { shell: true, cwd: <--project の値> })` を30秒、`fetch` を10秒のタイムアウトで）の組み立て、`checkUpdate` の呼び出し、標準出力への出力、終了コード（誤りは 2）。**`cwd` は、必ず `--project` の値にする**（`enabled` が、実行した場所のプロジェクトでの有効・無効を表している可能性があるため。[research.md](research.md) の未確認を参照）。配布元の URL は定数にする（[research.md](research.md) の R3）。T012 の (a)(b) が通ることを確認する
- [x] T017 [P] [US1] `plugins/anvil-harness/skills/check-update/SKILL.md` を新規作成する。frontmatter に `name`、`description`、`disable-model-invocation: true`。本文は、`node "${CLAUDE_PLUGIN_ROOT}/scripts/check-update.mjs" --project <プロジェクトのルート>` を実行して、出力を、そのまま利用者に伝えること、更新そのものは実行しないこと、導入先を変更しないことを書く。`node` を実行できなかったとき（コマンドが無い、など）は、その旨と、「更新の有無は確認できなかった」ことを、利用者に伝える。自分で版を推測して、補わない（`ludas-harness` の `setup` スキルの書き方に揃える）。T012 の (c) が通ることを確認する
- [x] T018 [US1] [quickstart.md](quickstart.md) の手順 3、4、5 を、実際に実行し、結果（出力、終了コード、`git status` の変化の有無）を、`quickstart.md` の末尾の「検証の記録」に追記する。ネットワークを使う手順 5 は、実際に切断して試すか、試せなかった場合は、その旨を書く。あわせて、導入先を `cwd` にして実行したときと、別の場所で実行したときで、同じエントリの `enabled` が変わるかを確かめ、結果を「検証の記録」に書く。確かめられなければ、「未確認」と書く

**Checkpoint**: US1 だけで、更新の有無と案内が、動く。MVP として、ここで止めてもよい

---

## Phase 4: User Story 2 — 何が変わったかを知る (Priority: P2)

**Goal**: 導入済みの版から最新の版までの、変更履歴の項目を、新しい順に示す。

**Independent Test**: `tests/update.test.mjs` の US2 のテスト。導入済みの版が 0.2.0、最新の版が 0.5.0 の入力で、0.3.0、0.4.0、0.5.0 だけが、新しい順に出る。

### Tests for User Story 2（先に書き、失敗を確認する）

- [x] T019 [US2] `tests/update.test.mjs` に、`selectChangeRange` のテストを足す（`data-model.md` の「変更の範囲の選び方」）。次を含める: 導入済みの版より新しく、最新の版以下を、新しい順に／導入済みの版自身の項目を含めない／導入済みの版が変更履歴のどの版より古いとき、最も古い版から示し、「それより前は変更履歴に無い」を示す／範囲内の `unreadable` を飛ばさず、読み取れなかったことを示し、他は示す／最新の版の項目が変更履歴に無いとき、その旨を示す／導入済みと最新が同じ、または導入済みが新しいとき、空。**失敗を確認する**
- [x] T020 [US2] `tests/update.test.mjs` に、「変更の一覧」の節のテストを足す。[contracts/check-update-cli.md](contracts/check-update-cli.md) の表の行ごとに: 更新あり（項目、要約、「`setup` の再実行: 要る（理由: …）／要らない」）／最新（「更新はありません」）／導入済みが新しい（「該当なし」）／最新の版を得られない（「省略しました」）／変更履歴だけ得られない（「変更履歴を得られませんでした」。他の節は、通常どおり）。**失敗を確認する**

### Implementation for User Story 2

- [x] T021 [US2] `plugins/anvil-harness/scripts/lib/update.mjs` に `selectChangeRange` を実装する。T019 が通ることを確認する
- [x] T022 [US2] `plugins/anvil-harness/scripts/lib/update.mjs` の `buildReport` に「変更の一覧」の節を足し、`checkUpdate` に、`CHANGELOG.md` の取得を足す。`plugins/anvil-harness/scripts/check-update.mjs` の実際の依存にも、`CHANGELOG.md` の取得を足す。T020 と、T011（取得の一部の失敗）が通ることを確認する
- [x] T023 [US2] [quickstart.md](quickstart.md) の手順 4 を、導入済みの版が古い導入先で実行する。古い版（0.2.0）が導入されたプロジェクトは、`claude plugin list --json` に実際に載っているので、その `projectPath` を `--project` に渡して、変更の一覧が、新しい順に出ることを確認する。結果を、`quickstart.md` の「検証の記録」に追記する

**Checkpoint**: US1 と US2 が、それぞれ動く

---

## Phase 5: User Story 3 — 導入先への影響を知る (Priority: P3)

**Goal**: `setup` の再実行の要否と、導入先に足りない止める設定を、名前で示す。更新の有無にかかわらず、不足を調べる。

**Independent Test**: `tests/update.test.mjs` と `tests/release.test.mjs` の US3 のテスト。

**依存**: 「再実行が要るか」は、US2 の変更の範囲を使うので、US2 のあとに行う。`deny.json` の切り出しと、足りない止める設定の検査は、US2 に依存しない。

### Tests for User Story 3（先に書き、失敗を確認する）

- [x] T024 [US3] `tests/release.test.mjs` （T007 で作成済み）に、`deny.json` の検査を足す。[contracts/deny-list-format.md](contracts/deny-list-format.md) に従い、`data-model.md` の `DenyList` を引用する。次を含める: 配列で、全要素が文字列で、`^Skill\([a-z0-9-]+(:[a-z0-9-]+)?\)$` に合う／重複が無い／Codex 用 `plugins/anvil-harness/codex/skills/setup/SKILL.md` の `[[skills.config]]` の `name` の集合が、`deny.json` の名前（`Skill(` と `)` を外し、`:` の後ろ）の集合と一致する／`plugins/anvil-harness/skills/setup/SKILL.md` が `deny.json` を参照し、本文に `"Skill(` で始まる一覧を持たない。**失敗を確認する**（`deny.json` が無いため）
- [x] T025 [US3] `tests/update.test.mjs` に、`readProjectDeny` と `missingDeny` のテストを足す。`data-model.md` の `ProjectDeny` と `DenyList` を引用する。次を含める: 共有設定とローカル設定の `permissions.deny` の和集合／片方が無いのは正常（空）／書式が不正な JSON は `unreadable`（ファイル名と理由）／`permissions.deny` が配列でない、文字列以外を含むときも `unreadable`／足りないものは、最新の版の一覧に含まれ、導入先に無いもので、一覧の順／設定が空のとき、すべてが足りない／`unreadable` のとき、不足の検査は省略（空として扱わない）。**失敗を確認する**
- [x] T026 [US3] `tests/update.test.mjs` に、「導入先への影響」の節のテストを足す。[contracts/check-update-cli.md](contracts/check-update-cli.md) の表の行ごとに: 更新あり（再実行の要否と理由。理由は、再実行が要る版のものを、新しい順に）／再実行が要る版が無いとき、再実行の案内は出ない／**最新のとき（導入済みの版が最新の版と同じ）も、足りない止める設定を示す**（spec Clarifications 質問 1）／足りないものが無いとき、その旨／最新の版の一覧を得られないとき、省略（理由つき）／設定が読めないとき、読めなかったファイルを示して省略／変更履歴を得られないとき、再実行の要否は「確認できません」で、足りない止める設定は示す。**失敗を確認する**

### Implementation for User Story 3

- [x] T027 [US3] `plugins/anvil-harness/skills/setup/deny.json` を新規作成する。`plugins/anvil-harness/skills/setup/SKILL.md` の「重なるスキルを止める」の節にある13件を、順序も含めて、そのまま移す（この時点では中身を変えず、`Skill(speckit-taskstoissues)` も含めた。のちに、spec-kit の更新で上流から無くなったので外し、12件にした。quickstart.md の「指摘 2 のその後」を参照）。移したあと、`git show HEAD:plugins/anvil-harness/skills/setup/SKILL.md` の一覧と、`deny.json` が、同じ内容・同じ順序であることを、確かめて記録する。次に、`setup` の `SKILL.md` の同じ節を、一覧を本文に持たず、`${CLAUDE_PLUGIN_ROOT}/skills/setup/deny.json` を読んで、足りないものだけを足す（既存の設定は消さない）という記述に直す。T024 が通ることを確認する
- [x] T028 [US3] `plugins/anvil-harness/scripts/lib/update.mjs` に `readProjectDeny` と `missingDeny` を実装する。T025 が通ることを確認する
- [x] T029 [US3] `plugins/anvil-harness/scripts/lib/update.mjs` の `buildReport` に「導入先への影響」の節を足し、`checkUpdate` に、`deny.json` の取得と、導入先の設定の読み取りを足す。`plugins/anvil-harness/scripts/check-update.mjs` の実際の依存にも、`deny.json` の取得と、`.claude/settings.json`・`.claude/settings.local.json` の読み取りを足す。T026 が通ることを確認する
- [x] T030 [US3] [quickstart.md](quickstart.md) の手順 4 を、止める設定が足りない導入先（`deny` を持たない導入先）で実行し、足りない設定が、名前で出ることを確認する。結果を「検証の記録」に追記する。手順 7（実際のセッションで `/anvil-harness:setup` が `deny.json` を使うこと）は、プラグインを更新した導入先でしか確かめられないので、T037 のあとに行い、行うまでは、「未確認」と記録する

**Checkpoint**: US1〜US3 が動く。4つの節が、すべて出る

---

## Phase 6: User Story 4 — 保守者が、変更履歴の書き忘れに気づく (Priority: P3)

**Goal**: 版を上げたのに変更履歴を書き忘れた、またはプラグイン定義の版がずれた、という誤りを、公開の前のテストで検出する。検査そのもの（`tests/release.test.mjs` の変更履歴の検査）は、`CHANGELOG.md` より先に必要なので、Foundational の T007 で書く。このフェーズは、その検出力の確認だけを行う。

**Independent Test**: [quickstart.md](quickstart.md) の手順 2（版をずらして、失敗を確認する）。

- [x] T031 [US4] T007 の検査は、T008 のあとは通るので、通ったままで見逃していないかを、**変異で確かめる**（T007 で失敗を先に確認済みなので、ここは、実ファイルに誤りがあるときの検出力の確認）。次の4つを、1つずつ、一時的に行い、失敗とメッセージを確認して、**すべて元に戻す**: (a) Claude Code 用 `plugin.json` の版だけを `9.9.9` にする／(b) `CHANGELOG.md` の先頭の項目の版を書き換えて、`plugin.json` と食い違わせる／(c) `CHANGELOG.md` のある版の再実行の行を消す／(d) `CHANGELOG.md` から `0.3.0` のブロックを消す。戻したあと、`git diff` で、これらのファイルに差分が無いことを確認する。結果を `quickstart.md` の「検証の記録」に追記する

**Checkpoint**: 4つのストーリーが、すべて動く

---

## Phase 7: リリースと仕上げ

**Purpose**: 0.6.0 への版の更新、README、全体の検証、レビュー

- [x] T032 `tests/release.test.mjs` の既知の版の定数に `0.6.0` を足す。**実行して、失敗を確認する**（`CHANGELOG.md` に `0.6.0` の項目が無いため）。憲法の「配布物の制約」（配布内容が変わったら版を上げる）の手順を、テストで先に押さえる
- [x] T033 3つのプラグイン定義（`plugins/anvil-harness/.claude-plugin/plugin.json`、`plugins/anvil-harness/.codex-plugin/plugin.json`、`.antigravity-plugin/plugin.json`）の `version` を `0.6.0` にし、`plugins/anvil-harness/CHANGELOG.md` に `0.6.0` の項目を足す。要約: 更新確認スキル `check-update` の追加／`setup` の止める対象の一覧を `deny.json` に切り出し（中身は同じ）。「`setup` の再実行: 要らない」（止める対象の中身を変えていないため）。T032 を含む全テストが通ることを確認する
- [x] T034 [P] `README.md` に、`check-update` の節を足す。使い方（`/anvil-harness:check-update`）、読むだけで導入先を変更しないこと、何を示すか（4つの節）、取得できないときの動作、更新の手順との関係、`deny.json`・`CHANGELOG.md` の役割と、版を上げるときの手順（`CHANGELOG.md` に項目を書き、3つの `plugin.json` を揃える。テストが検査する）、止める対象の一覧が、`deny.json` のほか、Codex 用 `SKILL.md`、`agents-block.md`、`context/flow.md`、`README.md`、`rules/AGENTS.md` にも載っていること（止める対象を変えるときの更新先）、限界（配布元の URL が定数であること、Claude Code 用だけであること、`${CLAUDE_PLUGIN_ROOT}` の展開が実際のセッションで未確認であること）を書く
- [x] T035 全体を検証する。`node --test tests/*.test.mjs` がすべて成功すること（既存の39件と、新しいテスト）、[quickstart.md](quickstart.md) の手順 1〜5 を再実行して、結果が、記録と合うこと。`git status` で、意図したファイルだけが変わっていることを確認する。失敗したテストや、飛ばした手順があれば、そのまま報告する
- [x] T036 `superpowers:requesting-code-review` で、`develop` から、このブランチまでの変更（`plugins/anvil-harness/`、`tests/update.test.mjs`、`tests/release.test.mjs`、`README.md`、`specs/001-check-update-skill/`）をレビューに出す（憲法「開発の手順」）。Critical と Important の指摘に対応する。誤りだと判断した指摘は、理由を示して、対応しない
- [ ] T037 **（PR のマージと、プラグインの更新のあと）** [quickstart.md](quickstart.md) の手順 6、7 を、実際のセッションで行う。プラグインを 0.6.0 に更新した導入先で、(a) `/anvil-harness:check-update` が、`${CLAUDE_PLUGIN_ROOT}` を展開して、実行されること、自動では呼ばれないこと、(b) `/anvil-harness:setup` が `deny.json` を使うこと、を確かめる。確かめるまで、[research.md](research.md) の未確認の1番目は、未確認のまま残す

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（T001、T002）**: すぐに始められる
- **Foundational（T003〜T008。T007 は US4 の検査を先に置いたもの）**: Setup のあと。**すべてのストーリーを、ブロックする**
- **US1（T009〜T018）**: Foundational のあと。他のストーリーに依存しない
- **US2（T019〜T023）**: US1 のあと（`buildReport` と `checkUpdate` を拡張する）
- **US3（T024〜T030）**: `deny.json` の切り出し（T024、T027）は、Foundational のあと、いつでも。足りない止める設定（T025、T028）は、US1 のあと。「再実行が要るか」（T026、T029 の一部）は、US2 のあと
- **US4（T031）**: T007、T008 のあと。US1〜US3 に依存しない
- **リリースと仕上げ（T032〜T037）**: すべてのストーリーのあと（T037 は、PR のマージのあと）

### Within Each User Story

- テスト（失敗を確認）→ 実装（通過を確認）。憲法の原則 II
- 同じファイル（`tests/update.test.mjs`、`plugins/anvil-harness/scripts/lib/update.mjs`）を触るタスクは、順番に行う（[P] を付けない）

### Parallel Opportunities

- T016 と T017: 別のファイル（`scripts/check-update.mjs` と `skills/check-update/SKILL.md`）で、T015 のあとなら、並行できる
- T034（README）は、他のファイルと独立しているので、T033 のあと、T035 の前に、並行できる
- `tests/release.test.mjs` は、T007 で作り、US3 の T024 が足す。同じファイルなので、並行せず、順番に行う
- 複数人で進めるなら、Foundational のあと、US1 と、US4 の確認（T031）を、別々に進められる

---

## Implementation Strategy

### MVP First（User Story 1 だけ）

1. Phase 1: Setup
2. Phase 2: Foundational（版の比較、変更履歴の読み取り、`CHANGELOG.md`）
3. Phase 3: US1
4. **止めて、確かめる**: T018 で、実際の導入先に対して動かし、更新の有無と案内を確認する
5. このとき、版は 0.6.0 に上げていないので、リリースしない。US1 だけで、リリースする場合は、T032、T033 の「変更履歴の要約」を、US1 の範囲に合わせる

### Incremental Delivery

1. Setup + Foundational → 版の比較と変更履歴が動く
2. US1 → 更新の有無と案内（MVP）
3. US2 → 変更の一覧
4. US3 → 導入先への影響（`deny.json` の切り出しを含む）
5. US4 → 書き忘れの検出
6. リリースと仕上げ → 0.6.0、README、レビュー

### コミットの区切り

コミット、PR、マージは、ユーザーの指示で行う。区切りの目安: (1) 設計の成果物（`GLOSSARY.md`、`specs/`、憲法）、(2) Foundational、(3) 各ストーリー、(4) リリースと仕上げ。

## Notes

- [P] のタスクは、別のファイルで、依存が無い
- [Story] は、タスクを、ユーザーストーリーに結びつける
- 各ストーリーは、単独で完了し、テストできる
- テストは、実装の前に、失敗を確認する。確認せずに、実装に進まない
- 失敗したテストや、飛ばした手順は、隠さずに報告する（憲法 IV）
