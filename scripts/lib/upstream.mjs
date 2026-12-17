import { createHash } from "node:crypto";

// SKILL.md の frontmatter から、台帳に必要な項目を取り出す。
export function parseSkill(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) throw new Error("frontmatter が見つかりません");
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].replace(/^"(.*)"$/, "$1");
  }
  if (!fields.name) throw new Error("frontmatter に name がありません");
  return {
    name: fields.name,
    description: fields.description,
    manualOnly: fields["disable-model-invocation"] === "true",
  };
}

// 改行コードの違いでハッシュが変わらないようにする。
export function hashSkill(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  return "sha256:" + createHash("sha256").update(normalized).digest("hex");
}

// 台帳と上流のスキル一覧を突き合わせて、差分を返す。
//   ledger:   { skills: { <name>: { status, hash, manualOnly } } }
//   upstream: { <name>: { hash, manualOnly } }
// status が use / internal のスキルは、本文の変化も見る（中身が変わると、フローとの整合を確認し直す必要がある）。
// status が deny 以外のスキルは、手動専用でなくなったかを見る（自動で呼ばれるようになると、フローと衝突しうる）。
// 上の2つで見ないもの（止める・対象外のスキルの本文の変化、止めるスキルの呼び出し方の変化）は、
// 対応は要らないが、--refresh は台帳のハッシュと手動専用の別を全スキルまとめて確定するので、
// 「確定される参考の変化」として quietChanged / quietInvocationChanged に分けて返す（drift にはしない）。
export function diffLedger(ledger, upstream) {
  const known = ledger.skills;
  const added = Object.keys(upstream).filter((n) => !(n in known));
  const removed = Object.keys(known).filter((n) => !(n in upstream));
  const both = Object.keys(known).filter((n) => n in upstream);
  const changed = both.filter(
    (n) => ["use", "internal"].includes(known[n].status) && known[n].hash !== upstream[n].hash,
  );
  const invocationChanged = both.filter(
    (n) => known[n].status !== "deny" && known[n].manualOnly !== upstream[n].manualOnly,
  );
  const quietChanged = both.filter(
    (n) => !["use", "internal"].includes(known[n].status) && known[n].hash !== upstream[n].hash,
  );
  const quietInvocationChanged = both.filter(
    (n) => known[n].status === "deny" && known[n].manualOnly !== upstream[n].manualOnly,
  );
  const drift = [added, removed, changed, invocationChanged].some((l) => l.length > 0);
  return { added, removed, changed, invocationChanged, quietChanged, quietInvocationChanged, drift };
}

// spec-kit のコマンドファイル（templates/commands/<name>.md）から、インストールされるスキル名を作る。
export function speckitSkillName(path) {
  const m = path.match(/([^/]+)\.md$/);
  return m ? `speckit-${m[1]}` : null;
}

// spec-kit の同梱拡張（extensions/<dir>）を、台帳では ext:<dir> という名前で扱う。
export function speckitExtensionName(dir) {
  return `ext:${dir}`;
}

// 台帳で「止める」と決めたスキルと、settings.json の permissions.deny が一致しているかを見る。
//   target が文字列なら、プラグイン名（Skill(<plugin>:<name>) の形）。
//   オブジェクトなら { prefix, namePrefix }。プロジェクトのスキル（Skill(<name>) の形）は prefix: "Skill(" にする。
//   namePrefix を付けると、その名前で始まるスキルだけを見る（他のプラグインの deny を巻き込まない）。
export function checkDeny(ledger, denyList, target) {
  const { prefix, namePrefix = "" } =
    typeof target === "string" ? { prefix: `Skill(${target}:` } : target;
  const denied = denyList
    .filter((d) => d.startsWith(prefix) && d.endsWith(")"))
    .map((d) => d.slice(prefix.length, -1))
    .filter((n) => n.startsWith(namePrefix));
  const wanted = Object.keys(ledger.skills).filter(
    (n) => n.startsWith(namePrefix) && ledger.skills[n].status === "deny",
  );
  const missing = wanted.filter((n) => !denied.includes(n));
  const extra = denied.filter((n) => !wanted.includes(n));
  return { missing, extra, ok: missing.length === 0 && extra.length === 0 };
}

// 差分を、ログや文書にそのまま貼れる Markdown にする。
export function renderReport({ diff, deny }) {
  const sections = [];
  const list = (title, names, hint) => {
    if (names.length) sections.push(`## ${title}\n${hint}\n\n${names.map((n) => `- \`${n}\``).join("\n")}`);
  };
  list("新しいスキル", diff.added, "台帳にありません。採用・内部利用・止める・対象外のどれにするか決めて、台帳に追記してください。");
  list("上流から消えたスキル", diff.removed, "削除または改名された可能性があります。AGENTS.md・README・各プラグインの flow の参照を直してください。");
  list("本文が変わったスキル（採用・内部利用）", diff.changed, "SKILL.md の中身を読み、フローの記述と合っているか確認してください。確認後に台帳のハッシュを更新します。");
  list("呼び出し方が変わったスキル", diff.invocationChanged, "手動専用かどうかが変わりました。自動で呼ばれるようになったスキルは、フローと衝突しないか確認してください。");
  list(
    "止める・対象外のスキルで、本文が変わったもの（参考）",
    diff.quietChanged ?? [],
    "対応は要りません。ただし `--refresh` を実行すると、これらのハッシュも確定され、次回から報告されません。確定する前に、本文を読んで、フローと衝突しないか確認してください。",
  );
  list(
    "止めるスキルで、呼び出し方が変わったもの（参考）",
    diff.quietInvocationChanged ?? [],
    "対応は要りません。ただし `--refresh` を実行すると、手動専用かどうかの変化も確定され、次回から報告されません。",
  );
  list("settings.json で止めていないスキル", deny.missing, "台帳では「止める」ですが、`permissions.deny` にありません。");
  list("台帳と食い違う deny", deny.extra, "`permissions.deny` で止めていますが、台帳では「止める」ではありません。");
  return sections.length ? sections.join("\n\n") : "差分なし";
}

// プラグインのスキルのディレクトリを決める。
// plugin.json に skills の一覧があればそれを使い、無ければ skills/ 直下のディレクトリを使う（既定の配置）。
export function resolveSkillDirs(manifest, defaultListing) {
  if (Array.isArray(manifest.skills)) return manifest.skills.map((d) => d.replace(/^\.\//, ""));
  return defaultListing.filter((e) => e.type === "dir").map((e) => e.path);
}

// --refresh の結果を作る。確認済みの差分だけを台帳に反映する。
//   更新するのは、台帳にあるスキルのハッシュと manualOnly、確認日、（分かれば）確認した版。
//   区分（status）と理由は変えない。台帳にない新スキルは追加しない（区分を決めるのは人間）。
//   上流から消えたスキルのエントリは残す（報告し続けるため）。渡された台帳は書き換えない。
export function applyRefresh(ledger, upstream, { date, version }) {
  const skills = {};
  for (const [name, entry] of Object.entries(ledger.skills)) {
    const up = upstream[name];
    skills[name] = up ? { ...entry, hash: up.hash, manualOnly: up.manualOnly } : { ...entry };
  }
  return {
    ...ledger,
    checkedAt: date,
    ...(version ? { checkedVersion: version } : {}),
    skills,
  };
}
