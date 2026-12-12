---
name: setup
description: anvil-harness を使うプロジェクトの初期設定を行う。spec-kit の初期化、github 拡張の追加、重なるスキルを止める permissions.deny の設定。プラグインを導入した直後や、`.specify/` がないときに、ユーザーが明示的に呼ぶ。
disable-model-invocation: true
---

# プロジェクトの初期設定

プラグインには `permissions.deny` と spec-kit のファイルを同梱できないため、このスキルでプロジェクトに設定する。
各手順は、実行前にユーザーへ内容を伝える。

## 1. spec-kit の初期化

`specify` コマンドがなければ、`uv tool install specify-cli` を案内する（`uv` は事前に必要）。

```bash
specify init --here --force --non-interactive --integration claude --script <sh または ps>
```

- OS が Windows なら `--script ps`、それ以外は `--script sh` にする。
- `--non-interactive` を付けないと、選択画面で止まる。
- 完了後、`.claude/skills/speckit-*` と `.specify/` ができていることを確認する。

## 2. github 拡張の追加（GitHub を使う場合のみ）

```bash
specify extension add github
```

## 3. 重なるスキルを止める

`.claude/settings.json` の `permissions.deny` に、次を追加する。既存の設定は消さずに、足りないものだけを足す。

```json
[
  "Skill(superpowers:brainstorming)",
  "Skill(superpowers:writing-plans)",
  "Skill(superpowers:executing-plans)",
  "Skill(mattpocock-skills:tdd)",
  "Skill(mattpocock-skills:code-review)",
  "Skill(mattpocock-skills:diagnosing-bugs)",
  "Skill(mattpocock-skills:to-spec)",
  "Skill(mattpocock-skills:to-tickets)",
  "Skill(mattpocock-skills:implement)",
  "Skill(mattpocock-skills:implement-spec)",
  "Skill(mattpocock-skills:pr)",
  "Skill(mattpocock-skills:wayfinder)",
  "Skill(speckit-taskstoissues)"
]
```

プラグイン内のスキルに `deny` が効くかは、公式ドキュメントでは確認できていない。
効かない場合に備えて、セッション開始時に渡される開発フローの規則でも、同じスキルを使わないよう指示している。

## 4. 完了の報告

実行したこと、実行しなかったこと、確認できなかったことを、ユーザーに伝える。
次は `/anvil-harness:flow` で手順を案内できる、と伝える。
