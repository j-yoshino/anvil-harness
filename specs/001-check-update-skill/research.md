# Research: anvil-harness の更新確認スキル

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-15

Technical Context の未確定事項を、実際に調べて決めた記録。調べた日は、すべて 2026-12-15。
「確認した」は、このリポジトリのこの環境（Windows 11、Claude Code、Node 22）で、実際に実行した結果。

## R1. 導入済みの版の取得元

**Decision**: `claude plugin list --json` を実行し、結果の配列から選ぶ。

**確認したこと**
- 出力は JSON の配列。各要素は `id`（`<plugin>@<marketplace>`）、`version`、`scope`、`enabled`、
  `installPath`、`installedAt`、`lastUpdated`、`projectPath` を持つ（32要素、うち anvil-harness は6要素）。
- `scope` の値は、このマシンの全要素で `project` と `local` の2つ。`claude plugin update --help` は、
  `user`、`project`、`local`、`managed` の4つを挙げている。
- 同じプラグインが、別のプロジェクトごとに別の要素として並ぶ（版が 0.2.0 と 0.5.0 で混在）。
  したがって、`projectPath` で、いまのプロジェクトのものに絞る必要がある。

**Rationale**: 公開されたコマンドの出力なので、内部ファイルの形式変更に影響されにくい。
`enabled`（無効の併記に必要）と `scope`（案内するコマンドに必要）を、1回の呼び出しで得られる。

**Alternatives considered**
- `~/.claude/plugins/installed_plugins.json` を直接読む: 内部ファイルで、形式が変わりうる。`enabled` を持たない。不採用。
- 導入先のキャッシュの `plugin.json` を読む: どのスコープのものか分からず、別プロジェクトのものと区別できない。不採用。

**選び方（spec FR-001、FR-002 の具体化）**
1. `id` の `@` より前が `anvil-harness` の要素だけを対象にする（マーケットプレイス名は固定しない。利用者が別名で追加している場合がある）。
2. `scope` が `local` または `project` で、`projectPath` が、いまのプロジェクトのルートと一致するものを、候補1とする。両方あるときは `local` を優先する。
3. 候補1が無ければ、`scope` が `user` または `managed` のものを、候補2とする。
4. どちらも無ければ「導入されていません」。
- パスの比較は、`path.resolve` で正規化し、Windows では大文字小文字を区別せず、区切りの違いと末尾の区切りを無視する。

**未確認**: `scope` が `user` や `managed` の要素の実際の形（`projectPath` の有無）。このマシンには存在しない。
`projectPath` が無い要素として扱う前提で、テストは、その形を模した入力で書く。

## R2. `claude` コマンドの、スクリプトからの起動

**Decision**: Node の `spawnSync("claude", [...], { shell: true })` で起動する。引数は固定の文字列だけで、利用者の入力を含めない。

**確認したこと**
- `shell: false` では、`claude` も `claude.exe` も `ENOENT`、`claude.cmd` は `EINVAL` で失敗した。
  `claude` は npm が作るシム（`...\npm\claude.cmd`）で、直接は起動できない。
- `shell: true` では、867ms で、終了コード 0、32要素の JSON を得た。
- 失敗したとき（コマンドが無い、終了コードが 0 以外、JSON が壊れている）は、spec FR-017 の扱い（導入済みの版を確認できなかった）にする。

**Rationale**: `shell: true` の危険（引数のシェル展開）は、引数が固定で、利用者の入力を含まないので、生じない。

## R3. 最新の版・変更履歴・止める対象の取得元

**Decision**: 配布元の `main` ブランチの3つのファイルを、`raw.githubusercontent.com` から、Node の `fetch` で読む。

- `https://raw.githubusercontent.com/j-yoshino/anvil-harness/main/plugins/anvil-harness/.claude-plugin/plugin.json`（最新の版）
- 同 `.../plugins/anvil-harness/CHANGELOG.md`（変更履歴）
- 同 `.../plugins/anvil-harness/skills/setup/deny.json`（止める対象の一覧）

**確認したこと**
- リポジトリは公開（`gh repo view`）。認証なしで、`plugin.json` と `README.md` が HTTP 200 で取れた。
- `marketplace update` は、マーケットプレイスの状態を変える（spec FR-003 が禁止）。使わない。

**取得の方針**
- 取得ごとに、10秒のタイムアウト（`AbortSignal.timeout`）。ネットワークの失敗、HTTP エラー、タイムアウトは、すべて「取得できなかった」として扱い、例外で全体を止めない。
- 3つのファイルは、独立に取得する。`plugin.json` が取れれば版の比較は示し、`CHANGELOG.md` が取れなければ変更の一覧だけを省く（spec FR-016 と、Edge Cases の「版は得られた」）。
- 配布元の URL は、スクリプトの定数にする。リポジトリの移動や改名があったときは、定数を直す（そのときは、導入済みの版にも、新しい URL が要る）。

**Alternatives considered**
- GitHub API（`gh api`）: 導入先に `gh` があるとは限らない。認証なしの API は、1時間あたりの回数制限がある。不採用。
- `git ls-remote` でタグを見る: このリポジトリには、タグがない。不採用。

## R4. 変更履歴の形式

**Decision**: `plugins/anvil-harness/CHANGELOG.md` を新設し、行単位で機械が読める形式にする。詳細は [contracts/changelog-format.md](contracts/changelog-format.md)。

**Rationale**
- インストールされたプラグインのキャッシュには、`plugins/anvil-harness/` の中身だけが入る（リポジトリ直下には置けない）。
  ただし、読むのは、**最新の版**の変更履歴なので、配布元の `main` から取る（R3）。導入済みのキャッシュのものは、古くて、新しい版の項目を持たない。
- Markdown の見出しと箇条書きだけで書けるので、人も読める。YAML や JSON より、書き忘れや、書き間違いに気づきやすい。

**Alternatives considered**
- PR の題名から自動で作る: 版とコミットの対応が無く、「`setup` の再実行が要るか」も書かれていない。spec の要件定義で不採用に決めた。
- JSON で書く: 書き手の負担が大きい。不採用。

**過去分の書き起こし（spec FR-009、SC-007）**: 0.1.0 から 0.5.0 まで。根拠は、次の2つ。
- 版ごとのコミットと PR の題名（`git log`、`gh pr list`）。0.1.0（初回）= 2026-11-29、0.2.0 = 2026-11-29、0.3.0 = 2026-12-11、0.4.0 = 2026-12-12、0.5.0 = 2026-12-12。
- `setup` の `deny` 一覧の件数の推移を、各版のコミットで数えた: 0.1.0 = 11件、0.2.0 = 11件、0.3.0 = 11件、0.4.0 = 11件、0.5.0 = 13件（`pr` と `wayfinder` を追加）。
  したがって、`setup` の再実行が要るのは、**0.5.0 だけ**。他の版は、一覧が変わっていない。
  （0.1.0 → 0.2.0 の間の、`setup` のそれ以外の変更は、未確認。タスクで、差分を読んで確かめる。）

## R5. 止める対象の一覧（`deny.json`）

**Decision**: `plugins/anvil-harness/skills/setup/deny.json` に、文字列の配列として切り出す。`setup` の `SKILL.md` は、この一覧を、ファイルとして参照する（本文に一覧を重複して持たない）。詳細は [contracts/deny-list-format.md](contracts/deny-list-format.md)。

**確認したこと**
- 現在の一覧は13件で、`Skill(speckit-taskstoissues)` を含む。このスキルは spec-kit 1.5.0 で、上流から削除されている（PR #15 で、このリポジトリ自身の設定からは外した）。
  プラグイン側の一覧は、古い spec-kit を使う利用者のために残してある、と判断した（前の作業での決定）。切り出しでは、中身を変えなかった。
  **実装後の変更**: 2回目のコードレビューを機に、ユーザーが、spec-kit の更新で無くなったものなので外す、と決めた。`deny.json` と Codex 用 `setup` から外し、12件にした。このリポジトリ自身の deny と、同じ集合になった（`release.test.mjs` が検査する）。
- Codex 用の `setup` は、同じ対象を、`[[skills.config]]` の `name = "..."`（接頭辞なし）で持つ（13件）。
  Claude Code 用と Codex 用の食い違いを防ぐため、テストで、名前の集合の一致を検査する（憲法「配布物の制約」）。

**Alternatives considered**
- `SKILL.md` の本文の一覧を、スクリプトが正規表現で読む: 文章の書き換えで壊れる。不採用。

## R6. スキルからのスクリプトの呼び出し

**Decision**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-update.mjs" --project <プロジェクトのルート>`。スキルは、実行して、結果を伝えるだけにする。

**確認したこと**
- 兄弟の ludas-harness の `setup` スキルが、同じ形（`node "${CLAUDE_PLUGIN_ROOT}/scripts/ludas-rules.mjs" ... --project <対象プロジェクトのルート>`）を使っている。
  spec FR-023（ludas-harness と揃える）にも合う。
- このシェルでは、`CLAUDE_PLUGIN_ROOT` は未設定。スキルの本文に書いた `${CLAUDE_PLUGIN_ROOT}` が、スキルの実行時に展開されるかは、**実際のセッションで確認していない**（ludas-harness が使っている形を踏襲するだけ）。
  → タスクに、導入して呼ぶ検証を入れる（quickstart の手順 6）。

## R7. 導入先の止める設定の読み方

**Decision**: `<プロジェクトのルート>/.claude/settings.json` と `<プロジェクトのルート>/.claude/settings.local.json` の `permissions.deny` を、和集合にして、最新の版の `deny.json` と比べる（spec の Clarifications、質問 2）。

- どちらかが存在しないのは正常（空として扱う）。
- 存在するが、JSON として読めないときは、「読めなかった」として、不足の検査を省略する。空として扱わない（spec Edge Cases）。
- `permissions.deny` が配列でない、または文字列以外を含むときも、読めなかったものとして扱う。
- 比べるのは、文字列の完全一致。大文字小文字と空白は、正規化しない（`setup` が書く形のまま）。

## R8. 版の比較

**Decision**: `^\d+\.\d+\.\d+$` に合う文字列だけを、3つの整数に分けて、辞書順でなく、数値で比べる。合わないときは、比べられなかったとして、更新の有無を断定しない（spec Edge Cases）。

- 文字列の比較（`"0.10.0" < "0.9.0"`）は、誤るので使わない。
- `0.6.0-beta` のような、接尾辞つきの版は、現時点で存在しない。形式に合わないものとして扱う（spec は、前提として、この扱いを許している）。

## R9. 出力の形式と終了コード

**Decision**: 結果は、Markdown で標準出力に出す。見出しは、ludas-harness と揃えた4つ（版、変更の一覧、導入先への影響、案内）。詳細は [contracts/check-update-cli.md](contracts/check-update-cli.md)。

- 「確認できなかった」は、失敗ではなく結果なので、終了コードは 0。
- 引数の誤り（`--project` が無い、など）と、想定外の例外だけが、終了コード 2。標準エラー出力に理由を出す。
- 導入先のファイルは、書き込まない（`fs.writeFile` 系を、一切使わない）。テストで、読み取り専用であることを検査する。

## R10. テストの置き場所と方法

**Decision**: リポジトリ直下の `tests/` に `node:test` で書く（既存の `tests/upstream.test.mjs` と同じ）。実行は `node --test tests/*.test.mjs`。

- 判定ロジックは、副作用のない関数として `plugins/anvil-harness/scripts/lib/update.mjs` に置き、入力（導入状態の JSON、取得した文字列、設定ファイルの内容）を引数で受ける。ネットワークとコマンド実行は、CLI の薄い層に閉じ込め、テストでは、関数を直接呼ぶ（モックの振る舞いを検証しない）。
- 保守者向けの検査（spec FR-018〜020）は、実ファイルを読むテストにする（3つの `plugin.json` と `CHANGELOG.md`）。
- CI（GitHub Actions）は撤廃済みなので、テストは手元で実行する。

## 未確認のまま残るもの（憲法 IV）

- `${CLAUDE_PLUGIN_ROOT}` が、スキルの本文で、実際に展開されること（R6）。
- `scope` が `user`、`managed` の要素の実際の形（R1）。
- 0.1.0 → 0.2.0 の間に、`setup` が、`deny` の一覧以外で変わったか（R4）。
- 導入先が Windows 以外（macOS、Linux）のときの、`shell: true` の挙動。`shell: true` は、POSIX では `/bin/sh` 経由になる。引数が固定なので、問題ないと考えるが、確認していない。
- `claude plugin list --json` の `enabled` が、実行した場所のプロジェクトに依存するか。2026-12-16 に、このリポジトリで実行したところ、anvil-harness の6件（`project` スコープ、それぞれ別の `projectPath`）すべてが `enabled: false` だった。原因は、`enabled` が実行した場所のプロジェクトでの有効・無効を表すこと（2026-12-16 に、導入先を `cwd` にして実測。0.5.0 の2件が `true` に変わった）。呼び出しの `cwd` を導入先にした（tasks.md T016）。解消

## 実装中に確認したこと

- 0.1.0 から 0.2.0 の間（未確認だった点の1つ）: `git log -- plugins/anvil-harness/skills/setup/SKILL.md` は、初回（9515421）と 0.5.0（4d5fafc）の2件だけ。0.2.0（d8b3058）と 0.3.0（134e4ef）、0.4.0（c2e9b8a）は、Claude Code 用の `setup` を変えていない。したがって、`setup` の再実行が要るのは 0.5.0 だけで、`CHANGELOG.md` の記述と一致する。0.4.0 は、Codex 用・Antigravity 用の `setup` を変えたが、この更新確認は Claude Code 用だけなので、再実行の要否には含めない。
- 0.5.0 の `setup` の差分は、`deny` の2行（`mattpocock-skills:pr`、`mattpocock-skills:wayfinder`）だけ。
