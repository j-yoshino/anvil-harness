#!/usr/bin/env node
// anvil-harness の更新確認の入口。引数の解釈、ネットワーク、コマンドの実行だけを行い、
// 判定は lib/update.mjs に任せる。導入先には、何も書き込まない（読むだけ）。
// 契約: specs/001-check-update-skill/contracts/check-update-cli.md

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkUpdate } from "./lib/update.mjs";

// 最新の版は、配布元（GitHub の main）のファイルから読む。リポジトリを移したときは、この定数を直す。
const RAW_BASE = "https://raw.githubusercontent.com/j-yoshino/anvil-harness/main/plugins/anvil-harness/";
const REMOTE_FILES = {
  "plugin.json": ".claude-plugin/plugin.json",
  "CHANGELOG.md": "CHANGELOG.md",
  "deny.json": "skills/setup/deny.json",
};
const FETCH_TIMEOUT_MS = 10_000;
const LIST_TIMEOUT_MS = 30_000;

const USAGE = "使い方: node check-update.mjs --project <プロジェクトのルート>";

export function parseArgs(argv) {
  if (argv.length === 2 && argv[0] === "--project" && argv[1] !== "") return { project: argv[1] };
  return null;
}

// 導入状態を、導入先のプロジェクトを cwd にして取得する
// （`enabled` が、実行した場所のプロジェクトでの有効・無効を表す可能性があるため）。
// Windows では、claude が npm のシムなので、shell: true が要る。引数は固定で、利用者の入力を含めない。
export function makeListPlugins(project, spawn = spawnSync) {
  return async () => {
    if (!existsSync(project)) throw new Error(`プロジェクトのディレクトリが見つかりません: ${project}`);
    const r = spawn("claude", ["plugin", "list", "--json"], {
      shell: true,
      cwd: project,
      encoding: "utf8",
      timeout: LIST_TIMEOUT_MS,
      windowsHide: true,
    });
    if (r.error) throw new Error(`claude plugin list を実行できませんでした: ${r.error.message}`);
    if (r.status !== 0) {
      const first = String(r.stderr || r.stdout || "").trim().split(/\r?\n/)[0];
      throw new Error(`claude plugin list が失敗しました（終了コード ${r.status}）${first ? `: ${first}` : ""}`);
    }
    return JSON.parse(r.stdout);
  };
}

// fetchImpl は、テストで差し替えるための引数。配布元の決まったファイルだけを読む。
export function makeFetchText(fetchImpl = fetch) {
  return async (name) => {
    const rel = REMOTE_FILES[name];
    if (!rel) throw new Error(`未知のファイル: ${name}`);
    const res = await fetchImpl(RAW_BASE + rel, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`${name} の取得が HTTP ${res.status} で失敗しました`);
    return res.text();
  };
}

// 導入先のファイルを読む。無いときは null。
export function makeReadProjectFile(project) {
  return async (rel) => {
    try {
      return await readFile(join(project, rel), "utf8");
    } catch (e) {
      if (e && e.code === "ENOENT") return null;
      throw e;
    }
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  const report = await checkUpdate(
    {
      listPlugins: makeListPlugins(args.project),
      fetchText: makeFetchText(),
      readProjectFile: makeReadProjectFile(args.project),
    },
    args.project,
  );
  process.stdout.write(report);
  return 0;
}

// 直接実行されたときだけ動く（テストから部品を読み込むときは動かさない）。
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (e) => {
      process.stderr.write(`想定外のエラー: ${e && e.stack ? e.stack : e}\n`);
      process.exitCode = 2;
    },
  );
}
