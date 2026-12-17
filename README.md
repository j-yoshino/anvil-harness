# anvil-harness

要件定義からレビューまでの開発フローを AI コーディングエージェントに一貫して実行させるためのプラグインです。
次の3つのエージェントに対応します。

- Claude Code
- Codex
- Antigravity

## 開発フロー

プラグインには、次の5つの工程が入っています。前の工程の成果物を、次の工程の入力にします。

| # | 工程 | 目的 | 主な成果物 |
|---|------|------|------------|
| 1 | 要件定義 | 何を作るか、なぜ作るかを明確にする | 要件定義書 |
| 2 | DDD（ドメイン駆動設計） | 業務知識をドメインモデルに落とし込む | ユビキタス言語、境界づけられたコンテキスト、集約・エンティティ・値オブジェクト |
| 3 | SDD（仕様駆動開発） | モデルを実装可能な仕様にする | 仕様書（振る舞い、入出力、受け入れ条件） |
| 4 | TDD（テスト駆動開発） | 仕様をテストにして、実装を進める | テスト、実装コード（Red → Green → Refactor） |
| 5 | レビュー | 要件・仕様・設計との整合性と品質を確認する | レビュー結果、修正指摘 |

```
要件定義 → DDD → SDD → TDD → レビュー
```

## 実行手順（Claude Code）

各工程で呼び出すスキルと順序です。どのスキルを使うかは [AGENTS.md](AGENTS.md) で固定しています。

### 0. プロジェクトの最初に1回だけ

| 順 | スキル | 内容 |
|----|--------|------|
| 0 | `/speckit-constitution` | 変わらない原則（用語は `GLOSSARY.md` に従う、テストファースト、工程の順序など）を憲法にする |

### 機能ごとに繰り返す

| 順 | 工程 | スキル | 内容 | 条件 |
|----|------|--------|------|------|
| 1 | 要件定義・DDD | `/grill-with-docs` | 計画を尋問し、`GLOSSARY.md` と ADR を作る | |
| 2 | SDD | `/speckit-specify` | `grill-with-docs` で決まった内容から `spec.md` を作る | |
| 3 | SDD | `/speckit-clarify` | 曖昧な点を質問して `spec.md` に反映する | 任意。`plan` の前に行う |
| 4 | SDD | `/speckit-plan` | 実装計画（`plan.md`）を作る | |
| 5 | SDD | `/speckit-checklist` | 要件の完全性・明確さを確認するチェックリストを作る | 任意。`plan` の後に行う |
| 6 | SDD | `/speckit-tasks` | 依存順のタスク（`tasks.md`）を作る | |
| 7 | SDD | `/speckit-analyze` | `spec.md`・`plan.md`・`tasks.md` の整合性を点検する | 任意。`tasks` の後、実装の前に行う |
| 8 | SDD | `/speckit-github-taskstoissues` | タスクを GitHub Issue にする | GitHub のみ。`github` 拡張（導入済み） |
| 9 | TDD | `superpowers:test-driven-development` | `tasks.md` のタスクを、テストを先に書いて実装する | `speckit-implement` の代わり |
| 10 | TDD | `/speckit-converge` | 実装と `spec.md`・`plan.md`・`tasks.md` を突き合わせ、未実装の分を `tasks.md` に追記する | 追記があれば、9 に戻る |
| 11 | レビュー | `superpowers:requesting-code-review` | 実装をレビューに出す | |
| 12 | 仕上げ | `/improve-codebase-architecture` | 設計の見直し候補を HTML レポートで出し、選んだ候補を質問で詰める | 任意。レビューの後。直すと決めたら、`tasks.md` に追記して 9 に戻る |
| 13 | 仕上げ | `/retro` | セッションを振り返り、AGENTS.md や自動チェックなど、エージェントの環境の改善案を出す | 任意。反映はユーザーの承認後 |

```
（最初に1回）constitution
      ↓
grill-with-docs → specify → [clarify] → plan → [checklist] → tasks → [analyze] → [github-taskstoissues]
      ↓
test-driven-development → converge ─(未実装あり)→ test-driven-development
      ↓（未実装なし）
requesting-code-review
      ↓
[improve-codebase-architecture] ─(直すと決めたら)→ tasks.md に追記して test-driven-development へ
      ↓
[retro]
```

[ ] は任意の工程です。

### 補足

- `checklist` の順序は、spec-kit の説明にある「`plan` の後」に従っています。`clarify` は `plan` の前、`analyze` は `tasks` の後で実装の前、と決まっています。
- Issue 化には、`github` 拡張の `/speckit-github-taskstoissues` を使います（旧 `speckit-taskstoissues` は、spec-kit の更新で無くなりました）。
- `speckit-implement` は使わず、`superpowers:test-driven-development` が肩代わりします。
- 12・13 の `improve-codebase-architecture` と `retro` は mattpocock-skills のスキルで、ユーザーが必要と判断したときだけ呼びます。`improve-codebase-architecture` は最初に `GLOSSARY.md` と ADR を読むので、`grill-with-docs` で用語集を作ってから使います。
- この2つは内部で `grilling` と `domain-modeling` を呼ぶため、この2つを `deny` に入れないでください。

## 不具合修正のフロー

実装に不備が見つかったときは、次の順で修正します。いずれも superpowers のスキルです。

| 順 | スキル | 内容 |
|----|--------|------|
| 1 | `superpowers:systematic-debugging` | 原因を特定する。原因が分かる前に、修正案を出さない |
| 2 | `superpowers:test-driven-development` | 不具合を再現する失敗テストを先に書き、直してテストを通す |
| 3 | `superpowers:requesting-code-review` | 修正をレビューに出す |

```
systematic-debugging → test-driven-development → requesting-code-review
```

- `mattpocock-skills:diagnosing-bugs` は使いません（`deny` で止めています）。
- 不具合の原因が仕様の誤りだったときは、先に SDD の成果物（`spec.md` など）を直してから、この流れに入ります。

## プラグインの導入（Claude Code）

```bash
claude plugin marketplace add j-yoshino/anvil-harness
claude plugin install anvil-harness@anvil-marketplace --scope project
```

導入後、プロジェクトで `/anvil-harness:setup` を一度実行します。

| 同梱するもの | 内容 |
|--------------|------|
| 依存プラグイン | mattpocock-skills、superpowers（自動で導入される） |
| `/anvil-harness:setup` | spec-kit の初期化、`github` 拡張の追加、重なるスキルを止める `permissions.deny` の設定 |
| `/anvil-harness:flow` | 次に呼ぶスキルを、手順の順に案内する |
| `/anvil-harness:check-update` | 導入済みの版と最新の版を比べ、変更の一覧、導入先への影響、更新の手順を示す（読むだけ） |
| SessionStart フック | 工程ごとの担当と「簡潔にしてはいけないもの」を、セッション開始時に渡す |

制約です。
- プラグインに `CLAUDE.md` は同梱できないので、フックで代替しています。
- プラグインに `permissions.deny` は同梱できないので、`/anvil-harness:setup` でプロジェクトに書き込みます。

### 更新の確認（Claude Code）

`/anvil-harness:check-update` は、導入済みの版と最新の版を比べて、更新があるかを確かめます。**読むだけ**で、導入先のファイルも設定も変更しません。更新そのものも実行せず、手順を示すだけです。自動では呼ばれず、呼んだときだけ動きます。

結果は、4つの節で示します。

| 節 | 内容 |
|----|------|
| 版 | 導入済みの版（スコープ、有効か無効か）、最新の版、比べた結果 |
| 変更の一覧 | 導入済みの版より新しく、最新の版以下の版の、変更の要約と、`setup` の再実行が要るか（理由つき）。新しい順 |
| 導入先への影響 | 更新したあとに `setup` を実行し直す必要があるか。導入先の `permissions.deny` に足りない止める設定（更新の有無にかかわらず調べる） |
| 案内 | 導入のスコープに合った更新のコマンド（`claude plugin marketplace update`、`claude plugin update`）、再起動、`setup` の実行 |

仕組みです。
- 導入済みの版は、`claude plugin list --json` から、いまのプロジェクトに効いている導入（`local`、`project`。なければ `user`、`managed`）を選んで読みます。
- 最新の版、変更の一覧、止める対象の一覧は、このリポジトリの `main` にある `plugin.json`、`CHANGELOG.md`、`skills/setup/deny.json` を読みます。`claude plugin marketplace update` は実行しません。
- ネットワークに接続できないときや、取得に失敗したときは、エラーで終わらず、「確認できませんでした」と伝え、分かった範囲だけを示します。
- 導入先の止める設定は、`.claude/settings.json` と `.claude/settings.local.json` の `permissions.deny` を合わせて調べます（ユーザー設定は調べません）。

限界です。
- 対象は `anvil-harness` 本体の版だけです。依存先（mattpocock-skills、superpowers、spec-kit）の更新は確認しません。
- Claude Code 用だけです。Codex 用と Antigravity 用は、まだありません。
- 配布元の URL（`j-yoshino/anvil-harness` の `main`）は、スクリプトに定数で書いてあります。リポジトリを移すと、古い版は、最新の版を得られなくなります。
- スキルの本文の `${CLAUDE_PLUGIN_ROOT}` が、実際のセッションで展開されることは、このスキルを導入した環境での確認が、まだです。
- Node 18 以上が必要です（`fetch` を使うため）。確認したのは v22.21.0 だけです。
- 確認したのは Windows だけです。macOS と Linux での `claude` の起動は、未確認です。

#### 版を上げるとき（保守者向け）

1. `plugins/anvil-harness/CHANGELOG.md` の先頭に、新しい版の項目を足します。書式は `specs/001-check-update-skill/contracts/changelog-format.md` です（見出し `## X.Y.Z (YYYY-MM-DD)`、`- ` で始まる要約、`setup の再実行: 要る|要らない`、要るときは `理由: …`）。
2. 3つのプラグイン定義（Claude Code 用、Codex 用、Antigravity 用）の `version` を、同じ値にします。
3. `tests/release.test.mjs` の既知の版の定数に、その版を足します。
4. `node --test tests/*.test.mjs` を実行します。版の不一致、変更履歴の書き忘れ、読み取れない書式は、ここで失敗します。

止める対象を変えるときは、`plugins/anvil-harness/skills/setup/deny.json` を直します（`setup` と更新確認が、同じ一覧を読みます）。このほか、止める対象は、Codex 用 `setup` の `SKILL.md`（`deny.json` との名前の一致は、テストが検査します）と、`agents-block.md`、`context/flow.md`、`README.md`、`rules/AGENTS.md` の記述にも載っているので、あわせて直します。

## 使用しているリポジトリ

| リポジトリ | 担当する工程・役割 |
|------------|--------------------|
| [mattpocock/skills](https://github.com/mattpocock/skills) | 要件定義・DDD（`grill-with-docs` など） |
| [github/spec-kit](https://github.com/github/spec-kit) | SDD（`speckit-*`） |
| [obra/superpowers](https://github.com/obra/superpowers) | TDD・レビュー |

## 上流の更新への対応

依存するリポジトリは、スキルを増やしたり、改名したり、中身を変えたりします。フローが壊れるのは版番号が変わったときではなく、こうした変化のときです。
そこで、上流の全スキル・コマンドを「台帳」に分類し、上流との差分を、必要なときに手元で確認します。

### 台帳

| 台帳 | 対象 | 記録するもの |
|------|------|--------------|
| [docs/upstream/mattpocock-skills.json](docs/upstream/mattpocock-skills.json) | mattpocock/skills の全スキル | 区分、理由、`SKILL.md` のハッシュ、手動専用かどうか |
| [docs/upstream/superpowers.json](docs/upstream/superpowers.json) | obra/superpowers の全スキル | 区分、理由、`SKILL.md` のハッシュ、手動専用かどうか |
| [docs/upstream/spec-kit.json](docs/upstream/spec-kit.json) | github/spec-kit のコマンド（`speckit-<name>`）と、同梱の拡張（`ext:<dir>`） | 区分、理由、ファイルのハッシュ、確認した版 |

| 区分 | 意味 |
|------|------|
| `use` | 工程で使う |
| `internal` | 他のスキルが内部で呼ぶ。止めない |
| `deny` | 工程と重なるので、`permissions.deny` で止める |
| `ignore` | 使わない（確認済み） |

### 確認

```bash
node scripts/check-upstream.mjs
```

次の差分を報告します。`gh` コマンドが要ります。終了コードは、0 = 差分なし、1 = 差分あり（対応が必要）、2 = 確認そのものに失敗（`gh` の失敗など）です。

| 差分 | 意味 |
|------|------|
| 新しいスキル | 台帳にありません。区分を決めて追記します |
| 上流から消えたスキル | 削除または改名です。各文書の参照を直します |
| 本文が変わったスキル（`use`・`internal`） | 中身を読み、フローの記述と合っているか確認します |
| 呼び出し方が変わったスキル | 手動専用かどうかが変わったもの（`deny` を除く）を出します。手動専用でなくなったものは、自動で呼ばれて衝突しないか確認します |
| `deny` の不一致 | 台帳の「止める」と、`.claude/settings.json` の `permissions.deny` がずれています |
| 止める・対象外のスキルで、本文が変わったもの（参考） | 対応は要りません。ただし、`--refresh` が報告なしに確定してしまうので、一覧にします。終了コードには影響しません |
| 止めるスキルで、呼び出し方が変わったもの（参考） | 同上（手動専用かどうかの変化） |

確認して問題なければ、`node scripts/check-upstream.mjs --refresh` で台帳のハッシュを更新します。区分は自動では変えません。`--refresh` は、「（参考）」の変化も含めて、全スキルのハッシュと手動専用の別を確定します。

### 実行のタイミング

GitHub Actions による自動実行は、行いません。上流のプラグインを更新したときや、フローを見直すときに、手元で `node scripts/check-upstream.mjs` を実行してください。確認ロジックのテストも、手元で実行します（`node --test tests/*.test.mjs`）。

このリポジトリを Claude Code で開いているときは、`/check-upstream` でも確認できます（[.claude/skills/check-upstream/SKILL.md](.claude/skills/check-upstream/SKILL.md)）。保守者向けで、プラグインには入りません。`/check-upstream` は、同じスクリプトを実行して、差分を報告し、対応案を出します。台帳や `settings.json` の変更、`--refresh` の実行は、承認を得てから行います。依存先プラグインの更新と、導入済みの版の確認は、しません。

制約です。
- 公式マーケットプレイス（`claude-plugins-official`）は、mattpocock-skills を特定のコミットに固定しています。台帳のハッシュは上流の main のものなので、利用者に届く内容とは、本文が少し違うことがあります。違いは、確認の最後に参考として出します。
- spec-kit の台帳は、最新リリースの内容と突き合わせます。確認の最後に、最新リリースの版と、このリポジトリの spec-kit の版を並べて出します（版の違いだけでは失敗にしません）。同梱の拡張は、入れない限り使われないので、`extension.yml` のハッシュだけを見ます。
- superpowers も、公式マーケットプレイスが固定したコミットを配布しています。台帳は main の内容なので、確認の最後に、main と固定コミットの版・内容の違いを出します。
- 台帳の対象は、mattpocock-skills、superpowers、spec-kit の3つです。`i-have-adhd` は依存から外したので、対象にしません。
- 自動実行をしないので、差分は、確認を実行するまで気づけません。

## バックアップ

上流のプラグインが削除・非公開になっても、このフローが動かなくならないように、使っているスキルを `backup/upstream-skills` ブランチにコピーしてあります。

- 対象: mattpocock-skills 1.3.1（8スキル）、superpowers 7.0.2（6スキル）、spec-kit v1.5.0（9スキルと、それが使う `.specify` の一部）。各上流の LICENSE を同梱しています。
- 出典、版、復元の手順は、そのブランチの README にあります。
- 孤立ブランチなので、`main` や `develop` にはマージしません。自動では更新しないので、使う版を上げたときは、手で入れ直します。

## プラグインの導入（Codex）

```bash
codex plugin marketplace add j-yoshino/anvil-harness
```

その後、`/plugins` から `anvil-harness` を導入し、プロジェクトで `$anvil-setup` を一度実行します。

| 同梱するもの | 内容 |
|--------------|------|
| `$anvil-setup` | 依存プラグインの確認、spec-kit の初期化（`--integration codex`）、`github` 拡張の追加、開発フローの規則の `AGENTS.md` への追記、重なるスキルの無効化（`.codex/config.toml`） |
| `$anvil-flow` | 次に呼ぶスキルを、手順の順に案内する |

Claude Code 用との違いです。
- 依存プラグインは自動で導入されません。`$anvil-setup` が、導入方法を案内します。
- 常時読み込む指示は、フックではなく `AGENTS.md` への追記で渡します。
- スキルは `$スキル名` で呼びます。

未確認の点です。
- Codex がインストールされていないため、プラグインの読み込みと動作は確認できていません。
- マニフェストと `config.toml` の書式は、公式ドキュメントの要約から作っています。
- `codex plugin add` の書式は、公式ドキュメントに記載がなく、mattpocock/skills の案内に従っています。

## プラグインの導入（Antigravity）

```bash
agy plugin install https://github.com/j-yoshino/anvil-harness
```

導入後、プロジェクトで `anvil-setup` を一度実行します。

| 同梱するもの | 内容 |
|--------------|------|
| `rules/AGENTS.md` | 工程ごとの担当と「簡潔にしてはいけないもの」を、常時読み込むルールとして渡す |
| `anvil-setup` | 依存プラグインの確認、spec-kit の初期化（`--integration agy`）、`github` 拡張の追加 |
| `anvil-flow` | 次に呼ぶスキルを、手順の順に案内する |

Claude Code・Codex 用との違いです。
- リポジトリのルートが、そのままプラグインになります（`.antigravity-plugin/plugin.json`、`skills/`、`rules/`）。
- 依存プラグインは自動で導入されません。`anvil-setup` が、導入方法を案内します。
- 重なるスキルを無効にする方法は確認できておらず、`rules/AGENTS.md` の指示だけで止めています。

未確認の点です。
- `agy` がインストールされていないため、プラグインの読み込みと動作は確認できていません。
- 常時読み込みのルール（`rules/AGENTS.md`）の仕様は、superpowers の設計文書に記載された `agy` 1.3.1 の調査結果に基づきます。
- ロゴ（512×512 の PNG）は未作成です。
- mattpocock-skills を `agy` に導入する手順は、公式の案内にありません。

## 対応エージェント

| エージェント | 状態 |
|--------------|------|
| Claude Code | 動作確認済み |
| Codex | 作成済み（動作は未確認） |
| Antigravity | 作成済み（動作は未確認） |

## ステータス

Claude Code 用は動作を確認済みです。Codex 用と Antigravity 用は作成済みですが、動作は確認できていません。
