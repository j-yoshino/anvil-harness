// anvil-harness の更新確認の判定ロジック。副作用を持たない関数だけを置く。
// ネットワークとコマンドの実行は、入口（scripts/check-update.mjs）が行う。
// 設計: specs/001-check-update-skill/（data-model.md、contracts/）

// ---- 版 ----

const reasonOf = (e) => (e && e.message ? e.message : String(e));

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;

// 版の文字列を、3つの整数に分ける。形式に合わないときは parts が null（比べられない）。
export function parseVersion(text) {
  const m = typeof text === "string" ? text.match(VERSION_RE) : null;
  return { text, parts: m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null };
}

// 導入済みの版と最新の版を、数字の大小で比べる。
// 結果: "older"（導入済みが古い）、"same"、"newer"（導入済みが新しい）、"incomparable"
export function compareVersions(installed, latest) {
  const a = parseVersion(installed).parts;
  const b = parseVersion(latest).parts;
  if (!a || !b) return "incomparable";
  for (let i = 0; i < 3; i++) {
    if (a[i] < b[i]) return "older";
    if (a[i] > b[i]) return "newer";
  }
  return "same";
}

// ---- 変更履歴 ----

const HEADING_RE = /^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)$/;
const RERUN_PREFIX = "setup の再実行:";
const RERUN_RE = /^setup の再実行: (要る|要らない)$/;
const REASON_RE = /^理由: (.+)$/;

function isRealDate(text) {
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

// CHANGELOG.md を読む。書式は contracts/changelog-format.md。
// 戻り値: { entries: 読めた版（ファイルの並びのまま）, unreadable: [{ heading, reason }] }
export function parseChangelog(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trimEnd());
  const blocks = [];
  for (const line of lines) {
    if (line.startsWith("## ")) blocks.push({ heading: line, body: [] });
    else if (blocks.length > 0) blocks[blocks.length - 1].body.push(line);
  }

  const entries = [];
  const unreadable = [];
  for (const { heading, body } of blocks) {
    const bad = (reason) => unreadable.push({ heading, reason });

    const h = heading.match(HEADING_RE);
    if (h && !isRealDate(h[2])) {
      bad(`日付 ${h[2]} が、存在しない日付です`);
      continue;
    }
    if (!h) {
      bad("見出しが `## X.Y.Z (YYYY-MM-DD)` の形ではありません");
      continue;
    }

    const summary = body
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).trim());
    if (summary.length === 0 || summary.some((s) => s === "")) {
      bad("変更の要約（`- ` で始まる行）がありません");
      continue;
    }

    const rerunLines = body.filter((l) => l.startsWith(RERUN_PREFIX));
    if (rerunLines.length !== 1) {
      bad(`「${RERUN_PREFIX}」の行が ${rerunLines.length} つあります（1つだけ必要です）`);
      continue;
    }
    const r = rerunLines[0].match(RERUN_RE);
    if (!r) {
      bad("再実行の行が「setup の再実行: 要る」または「setup の再実行: 要らない」の形ではありません");
      continue;
    }
    const rerun = r[1] === "要る";

    const reasonLines = body.filter((l) => l.startsWith("理由:"));
    if (rerun) {
      const reason = reasonLines.length === 1 ? reasonLines[0].match(REASON_RE) : null;
      if (!reason) {
        bad("再実行が「要る」のに、理由の行（`理由: …`）が、ちょうど1行ではありません");
        continue;
      }
      entries.push({ version: parseVersion(h[1]), date: h[2], summary, rerun, reason: reason[1] });
    } else {
      if (reasonLines.length > 0) {
        bad("再実行が「要らない」のに、理由の行があります");
        continue;
      }
      entries.push({ version: parseVersion(h[1]), date: h[2], summary, rerun });
    }
  }
  return { entries, unreadable };
}

// ---- 導入済みの版の選択 ----

const PLUGIN_NAME = "anvil-harness";

function pluginOf(id) {
  return typeof id === "string" ? id.split("@")[0] : null;
}

function marketplaceOf(id) {
  const i = typeof id === "string" ? id.indexOf("@") : -1;
  return i >= 0 ? id.slice(i + 1) : "";
}

// パスを比べるために正規化する。区切り文字、末尾の区切り、（Windows の）大文字小文字の違いを無視する。
function normalizePath(p, caseInsensitive) {
  let s = String(p).replace(/\\/g, "/").replace(/\/+$/, "");
  if (caseInsensitive) s = s.toLowerCase();
  return s;
}

// `claude plugin list --json` の配列から、いまのプロジェクトに効いている anvil-harness を選ぶ。
// 1. プロジェクトに結びつくもの（local、project）。両方あれば local
// 2. user、managed。両方あれば user
// 3. 無ければ null（導入されていません）
export function selectInstalled(list, projectRoot, { caseInsensitive = process.platform === "win32" } = {}) {
  const mine = (Array.isArray(list) ? list : []).filter(
    (e) => e && typeof e === "object" && pluginOf(e.id) === PLUGIN_NAME,
  );
  const root = normalizePath(projectRoot, caseInsensitive);
  const here = mine.filter(
    (e) =>
      (e.scope === "local" || e.scope === "project") &&
      typeof e.projectPath === "string" &&
      normalizePath(e.projectPath, caseInsensitive) === root,
  );
  return (
    here.find((e) => e.scope === "local") ||
    here.find((e) => e.scope === "project") ||
    mine.find((e) => e.scope === "user") ||
    mine.find((e) => e.scope === "managed") ||
    null
  );
}

// ---- 変更の範囲 ----

// 見出しの先頭が X.Y.Z のとき、その版（読み取れなかった版の位置を決めるため）
function versionOfHeading(heading) {
  const m = heading.match(/^## (\d+\.\d+\.\d+)(?=\s|$)/);
  return m ? parseVersion(m[1]) : null;
}

function cmp(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

// 導入済みの版より新しく、最新の版以下の項目を、新しい順に選ぶ（data-model.md の「変更の範囲の選び方」）。
// 戻り値: { entries, unreadable, olderThanLog, latestMissing }
export function selectChangeRange(changelog, installed, latest) {
  const empty = { entries: [], unreadable: [], olderThanLog: false, latestMissing: false };
  const from = parseVersion(installed).parts;
  const to = parseVersion(latest).parts;
  if (!from || !to || cmp(from, to) >= 0) return empty;

  const inRange = (v) => cmp(v, from) > 0 && cmp(v, to) <= 0;
  const entries = changelog.entries
    .filter((e) => e.version.parts && inRange(e.version.parts))
    .sort((a, b) => cmp(b.version.parts, a.version.parts));
  const unreadable = changelog.unreadable.filter((u) => {
    const v = versionOfHeading(u.heading);
    return v === null || v.parts === null || inRange(v.parts);
  });

  const known = changelog.entries.filter((e) => e.version.parts).map((e) => e.version.parts);
  const olderThanLog = known.length > 0 && known.every((v) => cmp(from, v) < 0);
  const latestSeen =
    changelog.entries.some((e) => e.version.text === latest) ||
    changelog.unreadable.some((u) => {
      const v = versionOfHeading(u.heading);
      return v && v.text === latest;
    });
  return { entries, unreadable, olderThanLog, latestMissing: !latestSeen };
}

// ---- 配布元の文章の整形 ----

const MAX_LINE = 200;

// 配布元の文章を、1行の文字列にする。制御文字と改行を空白にし、先頭の見出し・箇条書きの記号を取り除き、
// バッククォートを引用符にし、長いものは MAX_LINE 字で切る。
// 配布元の文章が、レポートの構造（見出し、項目）や、利用者への指示に見えることを避ける。
export function plainLine(s) {
  let t = String(s)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/`/g, "'")
    .replace(/^\s*(?:#+|[-*+>])\s*/, "")
    .trim();
  const chars = [...t];
  if (chars.length > MAX_LINE) t = chars.slice(0, MAX_LINE).join("") + "…";
  return t;
}

// ---- 止める設定 ----

const SETTINGS_FILES = [".claude/settings.json", ".claude/settings.local.json"];

// 導入先の .claude/settings.json と .claude/settings.local.json の permissions.deny の和集合を読む。
// 読めないファイルは、ファイル名と理由つきで unreadable にする（その場合、不足の検査は省略される）。
// readProjectFile(rel): 文字列、またはファイルが無いとき null。読めないとき例外。
export async function readProjectDeny(readProjectFile) {
  const deny = [];
  const unreadable = [];
  for (const file of SETTINGS_FILES) {
    let text;
    try {
      text = await readProjectFile(file);
    } catch (e) {
      unreadable.push({ file, reason: reasonOf(e) });
      continue;
    }
    if (text === null || text === undefined) continue;
    try {
      const list = JSON.parse(text.replace(/^\uFEFF/, ""))?.permissions?.deny;
      if (list === undefined) continue;
      if (!Array.isArray(list) || list.some((x) => typeof x !== "string")) {
        throw new Error("permissions.deny が、文字列の配列ではありません");
      }
      for (const x of list) if (!deny.includes(x)) deny.push(x);
    } catch (e) {
      unreadable.push({ file, reason: reasonOf(e) });
    }
  }
  return { deny, unreadable };
}

// 最新の版の一覧にあり、導入先に無いものを、一覧の順で返す。
export function missingDeny(latestDeny, projectDeny) {
  const have = new Set(projectDeny);
  return latestDeny.filter((x) => !have.has(x));
}

// ---- レポート ----

const RESULT_TEXT = {
  older: "更新があります",
  same: "最新です",
  newer: "導入済みの版の方が新しい（開発中の版の可能性）",
  incomparable: "版の形式が想定と違うため、比べられませんでした",
};

function versionSection(s, relation) {
  const out = ["## 版", ""];
  if (s.installed === null) {
    out.push("- 導入されていません");
    if (s.latestError) out.push(`- 最新の版を確認できませんでした（${s.latestError}）`);
    else if (s.latest) out.push(`- 最新: ${s.latest}`);
    return out;
  }
  if (s.installedError) {
    out.push(`- 導入済みの版を確認できませんでした（${s.installedError}）`);
  } else {
    const state = s.installed.enabled === false ? "無効" : "有効";
    out.push(`- 導入済み: ${s.installed.version}（スコープ: ${s.installed.scope}、${state}）`);
  }
  if (s.latestError) out.push(`- 最新の版を確認できませんでした（${s.latestError}）`);
  else out.push(`- 最新: ${s.latest}`);
  if (relation) out.push(`- 結果: ${RESULT_TEXT[relation]}`);
  return out;
}

// 版を比べられなかった理由。どちらの版を得られなかったかを、名指しする。
function whyNoRelation(s) {
  const installedMissing = Boolean(s.installedError) || !s.installed;
  const latestMissing = Boolean(s.latestError) || !s.latest;
  if (installedMissing && latestMissing) return "導入済みの版と最新の版の両方を確認できなかったため";
  if (installedMissing) return "導入済みの版を確認できなかったため";
  return "最新の版を確認できなかったため";
}

function changesSection(s, relation) {
  const out = ["## 変更の一覧", ""];
  if (s.installed === null) {
    out.push("- 省略しました（導入されていないため）");
    return out;
  }
  if (!relation) {
    out.push(`- 省略しました（${whyNoRelation(s)}）`);
    return out;
  }
  if (relation === "same") {
    out.push("- 更新はありません");
    return out;
  }
  if (relation === "newer") {
    out.push("- 該当なし（導入済みの版の方が新しいため）");
    return out;
  }
  if (relation === "incomparable") {
    out.push("- 省略しました（版を比べられないため）");
    return out;
  }
  if (s.changelogError || !s.changelog) {
    out.push(`- 変更履歴を得られませんでした（${s.changelogError || "取得していません"}）`);
    return out;
  }
  const r = selectChangeRange(s.changelog, s.installed.version, s.latest);
  for (const e of r.entries) {
    out.push(`### ${e.version.text} (${e.date})`, "");
    for (const line of e.summary) out.push(`- ${plainLine(line)}`);
    out.push(`- setup の再実行: ${e.rerun ? `要る（理由: ${plainLine(e.reason)}）` : "要らない"}`, "");
  }
  const notes = [];
  for (const u of r.unreadable) notes.push(`- 読み取れなかった版: ${u.heading}（${u.reason}）`);
  if (r.latestMissing) notes.push(`- 最新の版（${s.latest}）の項目が、変更履歴にありません`);
  if (r.olderThanLog) {
    const oldest = s.changelog.entries
      .filter((e) => e.version.parts)
      .sort((a, b) => cmp(a.version.parts, b.version.parts))[0];
    notes.push(`- 導入済みの版より前の項目は、変更履歴にありません（変更履歴にある最も古い項目は ${oldest.version.text} です）`);
  }
  if (r.entries.length === 0 && notes.length === 0) notes.push("- 該当する項目がありません");
  out.push(...notes);
  while (out[out.length - 1] === "") out.pop();
  return out;
}

function impactSection(s, relation) {
  const out = ["## 導入先への影響", ""];
  if (s.installed === null) {
    out.push("- 省略しました（導入されていないため）");
    return out;
  }

  // setup の再実行の要否（更新があるときだけ）
  if (relation === "older") {
    if (s.changelogError || !s.changelog) {
      out.push("- `setup` の再実行が要るかは、確認できません（変更履歴を得られないため）");
    } else {
      const r = selectChangeRange(s.changelog, s.installed.version, s.latest);
      const reruns = r.entries.filter((e) => e.rerun);
      if (reruns.length > 0) {
        out.push("- 更新したあと、`setup` を実行し直す必要があります。理由:");
        for (const e of reruns) out.push(`  - ${e.version.text}: ${plainLine(e.reason)}`);
      } else {
        out.push("- 更新による `setup` の再実行は要りません");
      }
      if (r.unreadable.length > 0 || r.latestMissing) {
        out.push("  - ただし、変更履歴に読み取れない版、または無い版があるため、再実行が要るかを確認し切れていない可能性があります");
      }
    }
  }

  // 足りない止める設定（更新の有無にかかわらず）
  if (s.latestError) {
    out.push("- 止める設定の不足の検査は省略しました（最新の版を確認できなかったため）");
  } else if (s.denyError || !s.latestDeny) {
    out.push(`- 止める設定の不足の検査は省略しました（最新の版の止める対象の一覧を得られないため: ${s.denyError || "取得していません"}）`);
  } else if (s.projectDeny && s.projectDeny.unreadable.length > 0) {
    for (const u of s.projectDeny.unreadable) {
      out.push(`- ${u.file} を読めなかったため、止める設定の不足の検査は省略しました（${u.reason}）。もう一方のファイルの内容も使っていません`);
    }
  } else if (s.projectDeny) {
    const missing = missingDeny(s.latestDeny, s.projectDeny.deny);
    if (missing.length === 0) {
      out.push("- 導入先に足りない止める設定はありません");
    } else {
      out.push("- 導入先に足りない止める設定:");
      for (const m of missing) out.push(`  - \`${plainLine(m)}\``);
      out.push("- `/anvil-harness:setup` を実行すると、足りない止める設定が足されます");
    }
  }
  return out;
}

const KNOWN_SCOPES = ["local", "project", "user", "managed"];

function guideSection(s, relation) {
  const out = ["## 案内", ""];
  if (s.installed === null) {
    out.push("- 省略しました（導入されていないため）");
    return out;
  }
  if (!relation) {
    out.push(`- 省略しました（${whyNoRelation(s)}）`);
    return out;
  }
  if (relation === "same") {
    out.push("- 最新です。足りない止める設定があれば、`/anvil-harness:setup` を実行してください");
    return out;
  }
  if (relation !== "older") {
    out.push("- 更新の案内は出しません（上の「版」を確認してください）");
    return out;
  }
  if (!KNOWN_SCOPES.includes(s.installed.scope)) {
    out.push("- 更新のコマンドは出しません（導入のスコープを確認できなかったため）。上の「版」を確認してください");
    return out;
  }
  const scope = s.installed.scope === "managed" ? "user" : s.installed.scope;
  const mp = marketplaceOf(s.installed.id);
  out.push(
    `1. \`claude plugin marketplace update ${mp}\``,
    `2. \`claude plugin update ${PLUGIN_NAME}@${mp} --scope ${scope}\``,
    "3. Claude Code を再起動する",
    "4. 必要なとき、`/anvil-harness:setup` を実行する（「導入先への影響」を確認してください）",
  );
  if (s.installed.scope === "managed") {
    out.push("", "組織の管理下の導入は、更新できないことがあります。");
  }
  return out;
}

// 状態から、Markdown のレポートを組み立てる。
// state: { installed: エントリ|null|undefined, installedError, latest, latestError, changelog, changelogError,
//   latestDeny: string[]|null, denyError, projectDeny: { deny, unreadable }|null }
export function buildReport(state) {
  const relation =
    state.installed && !state.installedError && state.latest && !state.latestError
      ? compareVersions(state.installed.version, state.latest)
      : null;
  const sections = [
    versionSection(state, relation),
    changesSection(state, relation),
    impactSection(state, relation),
    guideSection(state, relation),
  ];
  return sections.map((s) => s.join("\n")).join("\n\n") + "\n";
}

// ---- 全体 ----

// 依存（導入状態の取得、配布元の取得、導入先のファイルの読み取り）を受け取り、レポートを返す。
// どの取得が失敗しても、例外にしない（失敗は、レポートの中で「確認できませんでした」と伝える）。
// deps: { listPlugins(): Promise<array>, fetchText(name): Promise<string>, readProjectFile(rel): Promise<string|null> }
export async function checkUpdate(deps, projectRoot) {
  const [listed, pluginJson, changelogText, denyText, projectDeny] = await Promise.allSettled([
    deps.listPlugins(),
    deps.fetchText("plugin.json"),
    deps.fetchText("CHANGELOG.md"),
    deps.fetchText("deny.json"),
    readProjectDeny(deps.readProjectFile),
  ]);

  const state = {
    installed: undefined,
    installedError: null,
    latest: null,
    latestError: null,
    changelog: null,
    changelogError: null,
    latestDeny: null,
    denyError: null,
    projectDeny: null,
  };

  if (listed.status === "rejected") state.installedError = reasonOf(listed.reason);
  else if (!Array.isArray(listed.value)) state.installedError = "導入状態の出力が配列ではありません";
  else state.installed = selectInstalled(listed.value, projectRoot);

  if (pluginJson.status === "rejected") state.latestError = reasonOf(pluginJson.reason);
  else {
    try {
      const v = JSON.parse(pluginJson.value).version;
      if (typeof v !== "string" || v === "") throw new Error("plugin.json に version がありません");
      if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error("version が X.Y.Z の形式ではありません");
      state.latest = v;
    } catch (e) {
      state.latestError = `plugin.json を読めませんでした: ${reasonOf(e)}`;
    }
  }

  if (changelogText.status === "rejected") state.changelogError = reasonOf(changelogText.reason);
  else state.changelog = parseChangelog(changelogText.value);

  if (denyText.status === "rejected") state.denyError = reasonOf(denyText.reason);
  else {
    try {
      const list = JSON.parse(denyText.value);
      if (!Array.isArray(list) || list.some((x) => typeof x !== "string")) {
        throw new Error("deny.json が、文字列の配列ではありません");
      }
      state.latestDeny = list;
    } catch (e) {
      state.denyError = `deny.json を読めませんでした: ${reasonOf(e)}`;
    }
  }

  if (projectDeny.status === "fulfilled") state.projectDeny = projectDeny.value;
  else state.projectDeny = { deny: [], unreadable: [{ file: "(導入先の設定)", reason: reasonOf(projectDeny.reason) }] };

  return buildReport(state);
}
