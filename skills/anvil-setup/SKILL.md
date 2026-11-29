---
name: anvil-setup
description: anvil-harness を使うプロジェクトの初期設定を行う。依存プラグインの確認、spec-kit の初期化、github 拡張の追加。プラグインを導入した直後や、`.specify/` がないときに、ユーザーが明示的に呼ぶ。
---

# プロジェクトの初期設定（Antigravity）

開発フローの規則は、プラグインの `rules/AGENTS.md` が常時読み込まれるため、プロジェクトに追記する必要はない。
依存プラグインは自動では導入されないので、このスキルで案内する。各手順は、実行前にユーザーへ内容を伝える。

## 1. 依存プラグインの確認

次の3つが導入されているか、ユーザーに確認する。足りないものは、導入方法を案内する（自動では導入しない）。

| プラグイン | 導入方法 |
|------------|----------|
| superpowers | `agy plugin install https://github.com/obra/superpowers` |
| i-have-adhd | `agy plugin install https://github.com/ayghri/i-have-adhd` |
| mattpocock-skills | `agy` 向けの手順は、公式の案内に記載がない。Gemini CLI 向けの `gemini skills install https://github.com/mattpocock/skills.git --path skills/engineering` が使える可能性があるが、未確認。ユーザーに確認してから実行する |

## 2. spec-kit の初期化

`specify` コマンドがなければ、`uv tool install specify-cli` を案内する（`uv` は事前に必要）。

```bash
specify init --here --force --non-interactive --integration agy --script <sh または ps>
```

- OS が Windows なら `--script ps`、それ以外は `--script sh` にする。
- `--non-interactive` を付けないと、選択画面で止まる。
- 完了後、`.specify/` とスキルのファイルができていることを確認する。

## 3. github 拡張の追加（GitHub を使う場合のみ）

```bash
specify extension add github
```

## 4. 重なるスキルについて

重なるスキル（superpowers の `brainstorming`、mattpocock-skills の `tdd` など）を、Antigravity で無効にする方法は確認できていない。
そのため、`rules/AGENTS.md` の指示（「使わないもの」を起動しない）だけで止めている。確実には止まらない可能性を、ユーザーに伝える。

## 5. 完了の報告

実行したこと、実行しなかったこと、確認できなかったことを、ユーザーに伝える。
次は `anvil-flow` で手順を案内できる、と伝える。
