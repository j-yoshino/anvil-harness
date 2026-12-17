#!/usr/bin/env node
// 上流のスキル・コマンドの一覧と、台帳（docs/upstream/*.json）を突き合わせる。
//
//   node scripts/check-upstream.mjs            差分を調べる。差分があれば終了コード 1
//   node scripts/check-upstream.mjs --refresh  確認済みの差分を台帳に反映する（ハッシュと手動専用の別だけ。区分は変えない）
//
// 台帳ごとに、upstream.kind で上流の読み方を切り替える。
//   plugin  … mattpocock/skills のように、Claude Code プラグインとして配布されるスキル集
//   speckit … github/spec-kit のコマンド（templates/commands）と、同梱の拡張（extensions/）
//
// 上流の取得には `gh api` を使う（`gh auth login` 済みであること）。
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  parseSkill,
  hashSkill,
  diffLedger,
  checkDeny,
  renderReport,
  speckitSkillName,
  speckitExtensionName,
  resolveSkillDirs,
  applyRefresh,
} from "./lib/upstream.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ledgerDir = join(root, "docs/upstream");
const settingsPath = join(root, ".claude/settings.json");

const gh = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 1e8 }));
const ghText = (path) => Buffer.from(gh(path).content, "base64").toString("utf8");

// ---- mattpocock/skills のような、プラグインとして配布されるスキル集 ----

// ある ref（ブランチやコミット）時点の、全スキルの { hash, manualOnly } と、プラグインの版を集める。
// スキルのディレクトリは、plugin.json の skills の一覧、無ければ skills/ 直下から決める。
function fetchPluginSkills(repo, ref) {
  const manifest = JSON.parse(ghText(`repos/${repo}/contents/.claude-plugin/plugin.json?ref=${ref}`));
  const listing = Array.isArray(manifest.skills) ? [] : gh(`repos/${repo}/contents/skills?ref=${ref}`);
  const skills = {};
  for (const dir of resolveSkillDirs(manifest, listing)) {
    const text = ghText(`repos/${repo}/contents/${dir}/SKILL.md?ref=${ref}`);
    const { name, manualOnly } = parseSkill(text);
    skills[name] = { hash: hashSkill(text), manualOnly };
  }
  return { skills, version: manifest.version ?? null };
}

// 公式マーケットプレイスが固定しているコミットを調べる。固定が無ければ null。
function fetchPinnedSha(ledger) {
  const { marketplace, pluginName } = ledger.upstream;
  const catalog = JSON.parse(ghText(`repos/${marketplace.repo}/contents/${marketplace.path}`));
  return catalog.plugins.find((p) => p.name === pluginName)?.source?.sha ?? null;
}

// ---- github/spec-kit ----

// 最新リリースの時点の、コマンドと同梱拡張の { hash, manualOnly } を集める。
// コマンドは、インストールされるスキル名（speckit-<name>）で、拡張は ext:<dir> で表す。
function fetchSpeckit(repo, tag) {
  const items = {};
  for (const f of gh(`repos/${repo}/contents/templates/commands?ref=${tag}`)) {
    const name = speckitSkillName(f.name);
    if (!name) continue;
    items[name] = { hash: hashSkill(ghText(`repos/${repo}/contents/${f.path}?ref=${tag}`)), manualOnly: false };
  }
  for (const d of gh(`repos/${repo}/contents/extensions?ref=${tag}`)) {
    if (d.type !== "dir") continue;
    items[speckitExtensionName(d.name)] = {
      hash: hashSkill(ghText(`repos/${repo}/contents/${d.path}/extension.yml?ref=${tag}`)),
      manualOnly: false,
    };
  }
  return items;
}

// ---- 台帳ごとの確認 ----

function inspect(ledger, denyList) {
  const { kind, repo } = ledger.upstream;
  if (kind === "plugin") {
    const main = fetchPluginSkills(repo, "main");
    return {
      upstream: main.skills,
      latestVersion: main.version,
      deny: checkDeny(ledger, denyList, ledger.upstream.pluginName),
      notes: () => {
        const pin = fetchPinnedSha(ledger);
        if (!pin) return [];
        const pinned = fetchPluginSkills(repo, pin);
        const lag = Object.keys(main.skills).filter(
          (n) => !pinned.skills[n] || pinned.skills[n].hash !== main.skills[n].hash,
        );
        return [
          `main の版は ${main.version ?? "不明"}、公式マーケットプレイスの固定コミット（${pin.slice(0, 7)}）の版は ${pinned.version ?? "不明"} です。`,
          lag.length
            ? `固定コミットと main で内容が違うスキル: ${lag.join(", ")}`
            : "固定コミットは main と同じ内容です。",
        ];
      },
    };
  }
  if (kind === "speckit") {
    const tag = gh(`repos/${repo}/releases/latest`).tag_name;
    const initPath = join(root, ".specify/init-options.json");
    const local = existsSync(initPath) ? JSON.parse(readFileSync(initPath, "utf8")).speckit_version : null;
    return {
      upstream: fetchSpeckit(repo, tag),
      latestVersion: tag,
      deny: checkDeny(ledger, denyList, { prefix: "Skill(", namePrefix: "speckit-" }),
      notes: () => [
        `最新リリースは ${tag}、台帳を確認した版は ${ledger.checkedVersion ?? "未確認"}、このリポジトリの spec-kit は ${local ?? "未導入"} です。`,
        ...(local && `v${local}` !== tag ? ["このリポジトリの spec-kit が最新ではありません。更新は `specify integration upgrade` で行います。"] : []),
      ],
    };
  }
  throw new Error(`未対応の kind: ${kind}`);
}

// 参考情報は、取れなくても確認そのものは失敗にしない（理由を1行出す）。
const safeNotes = (r) => {
  try {
    return r.notes();
  } catch (e) {
    return [`参考情報を取得できませんでした: ${String(e.message).split("\n")[0]}`];
  }
};

// 終了コード: 0 = 差分なし、1 = 差分あり（対応が必要）、2 = 確認そのものに失敗（gh の失敗など）。
// 呼び出し側（シェルなど）が、差分と失敗を区別できるようにするため。
function main() {
  const refresh = process.argv.includes("--refresh");
  const denyList = JSON.parse(readFileSync(settingsPath, "utf8")).permissions?.deny ?? [];
  const files = readdirSync(ledgerDir).filter((f) => f.endsWith(".json")).sort();

  let failed = false;
  const blocks = [];
  const writes = [];
  for (const file of files) {
    const path = join(ledgerDir, file);
    const ledger = JSON.parse(readFileSync(path, "utf8"));
    const r = inspect(ledger, denyList);
    let diff = diffLedger(ledger, r.upstream);

    if (refresh) {
      const next = applyRefresh(ledger, r.upstream, {
        date: new Date().toISOString().slice(0, 10),
        version: r.latestVersion ?? null,
      });
      writes.push([path, next]);
      // 反映したのはハッシュと手動専用の別だけ。新規・削除は、引き続き報告する。
      diff = { ...diffLedger(next, r.upstream), changed: [], invocationChanged: [], quietChanged: [], quietInvocationChanged: [] };
      diff.drift = diff.added.length > 0 || diff.removed.length > 0;
    }

    if (diff.drift || !r.deny.ok) failed = true;
    blocks.push(
      [
        `# ${ledger.upstream.title ?? ledger.upstream.repo}（${file}）`,
        renderReport({ diff, deny: r.deny }),
        ...safeNotes(r).map((n) => `参考: ${n}`),
      ].join("\n\n"),
    );
  }

  // すべての台帳の確認が終わってから書き込む（途中で失敗したとき、一部だけ更新された状態にしない）。
  for (const [path, next] of writes) writeFileSync(path, JSON.stringify(next, null, 2) + "\n");

  console.log(blocks.join("\n\n"));
  if (refresh) console.log("\n台帳を更新しました。");
  return failed ? 1 : 0;
}

try {
  process.exit(main());
} catch (e) {
  console.error(`確認に失敗しました: ${e.message}`);
  process.exit(2);
}
