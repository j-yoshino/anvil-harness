# Quickstart: 更新確認スキルの検証

**Spec**: [spec.md](spec.md) | **Contracts**: [contracts/](contracts/)

この機能が、端から端まで動くことを確かめる手順。実装は、`tasks.md` に従う。ここには、実装の中身を書かない。

## 前提

- リポジトリのルートで作業する。Node 22 と、`claude` コマンドが使える。
- ネットワークに接続できる（手順 3〜5 の一部）。

## 1. 自動テスト（保守者向けの検査を含む）

```powershell
node --test tests/*.test.mjs
```

期待: すべて成功する。含まれる検査:
- 版の比較（古い、同じ、新しい、比べられない。`0.10.0` と `0.9.0` の大小を含む）
- 導入済みの版の選択（別のプロジェクトのものを使わない、`local` を優先、無効の併記、導入されていない）
- 変更履歴の読み取り（正常、読み取れない版を飛ばす、再実行の理由の有無）
- 変更の範囲の選択（新しい順、導入済みの版を含めない、変更履歴より古い導入済みの版）
- 止める設定の不足（共有設定とローカル設定の和集合、読めないファイル、空）
- 結果の組み立て（契約の表の各行）
- 導入先に何も書き込まない（読み取り専用）
- 3つのプラグイン定義の版が一致し、変更履歴の最新の版と同じ（spec FR-018、FR-019）
- `deny.json` と、Codex 用 `setup` の対象が一致する

## 2. 保守者向けの検査が、書き忘れで失敗すること（spec User Story 4）

```powershell
# 例: Claude Code 用の plugin.json の version だけを、一時的に 9.9.9 にして実行し、失敗を確認してから戻す
node --test tests/*.test.mjs
```

期待: 版の不一致を報告して、失敗する。戻すと成功する。

## 3. 配布元に対して、実際に動かす（読むだけ）

```powershell
node plugins/anvil-harness/scripts/check-update.mjs --project "$PWD"
```

期待:
- 4つの節（版、変更の一覧、導入先への影響、案内）が出る。
- このリポジトリ自身は、`anvil-harness` を導入していないので、「導入されていません」が出る（導入先ではなく、配布元のため）。最新の版と、止める設定の不足は、示される。
- `git status` に、変化が無い。

## 4. 導入先を想定して、実際に動かす

`anvil-harness` を導入したプロジェクトのルートを渡す。

```powershell
node plugins/anvil-harness/scripts/check-update.mjs --project "<導入先のプロジェクトのルート>"
```

期待:
- 導入済みの版、スコープ、有効か無効かが出る。
- 配布元の版と比べた結果が出る。更新があれば、変更の一覧と、スコープに合った更新のコマンドが出る。
- 実行の前後で、その導入先の `git status` が変わらない。

## 5. 取得できないときの動作（spec FR-016、SC-004）

ネットワークを切る、または、`HTTPS_PROXY` に到達できない値を設定して、手順 3 を再実行する。

```powershell
$env:HTTPS_PROXY = "http://127.0.0.1:9"; node plugins/anvil-harness/scripts/check-update.mjs --project "$PWD"; Remove-Item Env:HTTPS_PROXY
```

期待: エラーで終わらず、終了コード 0。「最新の版を確認できませんでした」が出る。導入済みの版が分かる導入先では、それが出る。
（注: Node の `fetch` が `HTTPS_PROXY` を見るかは、確認していない。見ない場合は、ネットワークを実際に切って試す。）

## 6. スキルとして、実際のセッションで呼ぶ（未確認の項目の確認）

1. このブランチのプラグインを、テスト用のプロジェクトに導入する（更新の手順は、README）。
2. Claude Code を再起動し、`/anvil-harness:check-update` を呼ぶ。

期待:
- スキルの本文の `${CLAUDE_PLUGIN_ROOT}` が展開され、スクリプトが実行され、4つの節が伝えられる。
- 自動では呼ばれない（`disable-model-invocation: true`）。

これは、research.md の「未確認」の最初の項目（`${CLAUDE_PLUGIN_ROOT}` の展開）の確認を兼ねる。展開されない場合は、スキルの呼び出し方を、plan に戻って見直す。

## 7. `setup` が、`deny.json` を使うこと（spec FR-013）

テスト用のプロジェクトで `/anvil-harness:setup` を呼び、`.claude/settings.json` の `permissions.deny` に、`deny.json` の13件が足されることを確認する。既存の設定が消えていないこと。
