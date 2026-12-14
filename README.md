# upstream-skills バックアップ

`anvil-harness` が使っている上流のスキルを、そのままコピーして残したブランチです。
上流のプラグインが、削除・非公開・大きな仕様変更になっても、`anvil-harness` の開発フローを動かし続けられるようにするためのものです。

このブランチは、`main` や `develop` とは履歴を共有しません（孤立ブランチ）。マージしないでください。

## 収録内容

| ディレクトリ | 出典 | 版 | 収録したスキル |
|--------------|------|----|----------------|
| `mattpocock-skills/` | https://github.com/mattpocock/skills | プラグイン 1.3.1（公式マーケットプレイスが固定しているコミット `49dd158d1076134a641b33efb035946536778336`） | `grill-with-docs`、`research`、`codebase-design`、`improve-codebase-architecture`、`retro`、`domain-modeling`、`grilling`、`writing-for-agents` |
| `superpowers/` | https://github.com/obra/superpowers | プラグイン 7.0.2（固定コミット `22f0b463e7a5e579904dd6211a520321035526f7`） | `test-driven-development`、`subagent-driven-development`、`systematic-debugging`、`requesting-code-review`、`verification-before-completion`、`using-superpowers` |
| `spec-kit/` | https://github.com/github/spec-kit | v1.5.0（`github` 拡張は 1.0.2） | `speckit-constitution`、`-specify`、`-clarify`、`-plan`、`-checklist`、`-tasks`、`-analyze`、`-converge`、`-github-taskstoissues`。あわせて、これらが使う `.specify/templates`、`.specify/scripts`、`.specify/extensions/github` |

mattpocock-skills と superpowers は、実際にインストールされて動いていたキャッシュ（`~/.claude/plugins/cache/claude-plugins-official/`）から、スキルのディレクトリごと（補助ファイルを含む）コピーしました。つまり、動作を確認した版そのものです。
spec-kit は、`anvil-harness` リポジトリに導入済みのファイルをコピーしました。

各ディレクトリに、上流の `LICENSE`（いずれも MIT）を同梱しています。再配布や改変をするときは、その表記を残してください。

## 収録しなかったもの

- 「使わない」と決めたスキル（`mattpocock-skills:tdd`、`:code-review`、`superpowers:brainstorming` など）と、`speckit-implement`、同梱の他の拡張。
  上流との区分は、`main` ブランチの `docs/upstream/*.json`（台帳）にあります。
- 台帳で `use`・`internal` のスキルが参照しているが、収録しなかったスキル。意図して外したものなので、復元後に呼ばれても行き止まりになります。
  - superpowers: `finishing-a-development-branch`、`using-git-worktrees`（`subagent-driven-development` が、完了・統合の段階で呼ぶ）、`brainstorming`、`writing-skills`（`using-superpowers` が挙げる）
  - spec-kit: `speckit-git-commit`（`git` 拡張。`specify`・`plan`・`tasks` などのフックが呼ぶ）、`speckit-implement`
  - 必要になったら、上流から取り込むか、本文の該当箇所を読み飛ばしてください。
- spec-kit の `.specify` のうち、プロジェクトごとに作られるもの（`memory/constitution.md`、`extensions.yml`、`init-options.json`、`feature.json` など）。スキルがこれらを参照しますが、`speckit-constitution` などで作り直せます。無いときの挙動は、確認していません。
- スキルが参照する、他の拡張の README（`git` 拡張、`docs/reference/integrations.md` など）。
- superpowers のセッション開始フック（`hooks/`）。`using-superpowers` の本文だけを収録しています。
- 各プラグインの `README`、テスト、`node_modules` など、スキルの動作に関係しないもの。

## 復元のしかた

プラグインが入手できなくなったときは、使うスキルを、プロジェクトのスキルとして置きます。

```bash
git fetch origin backup/upstream-skills
git worktree add ../upstream-skills-backup backup/upstream-skills

# 例: Claude Code のプロジェクトスキルとして置く
mkdir -p .claude/skills
cp -r ../upstream-skills-backup/mattpocock-skills/skills/*/* .claude/skills/
cp -r ../upstream-skills-backup/superpowers/skills/* .claude/skills/
cp -r ../upstream-skills-backup/spec-kit/.claude/skills/* .claude/skills/
mkdir -p .specify
cp -r ../upstream-skills-backup/spec-kit/.specify/. .specify/
```

注意点です。

- プロジェクトのスキルとして置くと、スキル名から、プラグインの接頭辞（`mattpocock-skills:`、`superpowers:`）が外れます（例: `superpowers:test-driven-development` は `test-driven-development`）。`anvil-harness` の `AGENTS.md` やフローの記述にある名前を、置いた名前に合わせて読み替えてください。
- スキルの本文の中に、他のスキルを接頭辞つきの名前（`superpowers:requesting-code-review` など）で呼ぶ箇所があります。接頭辞なしで置いた場合は、そのままでは解決できないことがあります。必要なら、本文を読み替えてください。この読み替えは、動作を確認していません。
- spec-kit は、`specify` CLI で導入し直すのが正規の手順です。このコピーは、CLI も入手できなくなったときの、最後の手段です。
- 「使わない」スキルを止めていた `permissions.deny` は、プラグインを介さなくなるので、不要になります（そもそもコピーしていません）。

## 更新について

このブランチは、自動では更新しません。`anvil-harness` で使う版を上げたとき（`docs/upstream/*.json` の台帳を `--refresh` したとき）に、手で入れ直してください。
