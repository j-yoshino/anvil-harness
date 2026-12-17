import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSkill, hashSkill } from "../scripts/lib/upstream.mjs";

const SKILL = [
  "---",
  "name: grill-with-docs",
  'description: "A relentless interview."',
  "disable-model-invocation: true",
  "---",
  "",
  "本文",
].join("\n");

test("parseSkill は name と description を frontmatter から取り出す", () => {
  const s = parseSkill(SKILL);
  assert.equal(s.name, "grill-with-docs");
  assert.equal(s.description, "A relentless interview.");
});

test("parseSkill は disable-model-invocation: true を manualOnly にする", () => {
  assert.equal(parseSkill(SKILL).manualOnly, true);
});

test("parseSkill は disable-model-invocation が無ければ manualOnly を false にする", () => {
  const text = "---\nname: tdd\ndescription: Test-driven development.\n---\n本文";
  assert.equal(parseSkill(text).manualOnly, false);
});

test("parseSkill は CRLF の frontmatter も読める", () => {
  assert.equal(parseSkill(SKILL.replace(/\n/g, "\r\n")).name, "grill-with-docs");
});

test("parseSkill は frontmatter が無い入力を拒否する", () => {
  assert.throws(() => parseSkill("本文だけ"), /frontmatter/);
});

test("hashSkill は改行コードの違い（CRLF と LF）を無視する", () => {
  assert.equal(hashSkill("a\r\nb\r\n"), hashSkill("a\nb\n"));
});

test("hashSkill は本文が変わるとハッシュも変わる", () => {
  assert.notEqual(hashSkill("a\n"), hashSkill("b\n"));
});

// --- diffLedger ---
import { diffLedger } from "../scripts/lib/upstream.mjs";

const entry = (status, hash, manualOnly = false) => ({ status, hash, manualOnly });
const up = (hash, manualOnly = false) => ({ hash, manualOnly });

test("diffLedger は台帳にない上流スキルを added に出す", () => {
  const ledger = { skills: { tdd: entry("deny", "h1") } };
  const upstream = { tdd: up("h1"), newone: up("h2") };
  assert.deepEqual(diffLedger(ledger, upstream).added, ["newone"]);
});

test("diffLedger は上流から消えたスキルを removed に出す", () => {
  const ledger = { skills: { tdd: entry("deny", "h1"), gone: entry("ignore", "h2") } };
  const upstream = { tdd: up("h1") };
  assert.deepEqual(diffLedger(ledger, upstream).removed, ["gone"]);
});

test("diffLedger は採用スキルのハッシュ変化を changed に出す", () => {
  const ledger = { skills: { retro: entry("use", "old") } };
  assert.deepEqual(diffLedger(ledger, { retro: up("new") }).changed, ["retro"]);
});

test("diffLedger は内部利用スキルのハッシュ変化も changed に出す", () => {
  const ledger = { skills: { grilling: entry("internal", "old") } };
  assert.deepEqual(diffLedger(ledger, { grilling: up("new") }).changed, ["grilling"]);
});

test("diffLedger は止める・対象外のスキルの本文変化を無視する", () => {
  const ledger = { skills: { tdd: entry("deny", "old"), triage: entry("ignore", "old") } };
  const r = diffLedger(ledger, { tdd: up("new"), triage: up("new") });
  assert.deepEqual(r.changed, []);
});

test("diffLedger は対象外スキルが手動専用でなくなったら invocationChanged に出す", () => {
  const ledger = { skills: { wait: entry("ignore", "h", true) } };
  assert.deepEqual(diffLedger(ledger, { wait: up("h", false) }).invocationChanged, ["wait"]);
});

test("diffLedger は止めるスキルの呼び出し方の変化を無視する", () => {
  const ledger = { skills: { tdd: entry("deny", "h", false) } };
  assert.deepEqual(diffLedger(ledger, { tdd: up("h", true) }).invocationChanged, []);
});

test("diffLedger は差分が無ければ drift を false にする", () => {
  const ledger = { skills: { retro: entry("use", "h", true) } };
  const r = diffLedger(ledger, { retro: up("h", true) });
  assert.equal(r.drift, false);
});

test("diffLedger は差分が1つでもあれば drift を true にする", () => {
  const ledger = { skills: {} };
  assert.equal(diffLedger(ledger, { x: up("h") }).drift, true);
});

// --- checkDeny ---
import { checkDeny } from "../scripts/lib/upstream.mjs";

const ledgerForDeny = {
  skills: {
    tdd: { status: "deny" },
    pr: { status: "deny" },
    retro: { status: "use" },
  },
};

test("checkDeny は台帳で止めるのに settings に無いスキルを missing に出す", () => {
  const deny = ["Skill(mattpocock-skills:tdd)"];
  assert.deepEqual(checkDeny(ledgerForDeny, deny, "mattpocock-skills").missing, ["pr"]);
});

test("checkDeny は settings で止めているのに台帳が止める扱いでないスキルを extra に出す", () => {
  const deny = ["Skill(mattpocock-skills:tdd)", "Skill(mattpocock-skills:pr)", "Skill(mattpocock-skills:retro)"];
  assert.deepEqual(checkDeny(ledgerForDeny, deny, "mattpocock-skills").extra, ["retro"]);
});

test("checkDeny は他のプラグインの deny を無視する", () => {
  const deny = [
    "Skill(mattpocock-skills:tdd)",
    "Skill(mattpocock-skills:pr)",
    "Skill(superpowers:brainstorming)",
  ];
  const r = checkDeny(ledgerForDeny, deny, "mattpocock-skills");
  assert.deepEqual([r.missing, r.extra, r.ok], [[], [], true]);
});

// --- renderReport ---
import { renderReport } from "../scripts/lib/upstream.mjs";

const NO_DIFF = { added: [], removed: [], changed: [], invocationChanged: [], drift: false };
const NO_DENY = { missing: [], extra: [], ok: true };

test("renderReport は差分が無ければ「差分なし」と出す", () => {
  assert.match(renderReport({ diff: NO_DIFF, deny: NO_DENY }), /差分なし/);
});

test("renderReport は新しいスキル名を出す", () => {
  const diff = { ...NO_DIFF, added: ["newone"], drift: true };
  const text = renderReport({ diff, deny: NO_DENY });
  assert.match(text, /新しいスキル/);
  assert.match(text, /newone/);
});

test("renderReport は deny の不一致を出す", () => {
  const deny = { missing: ["pr"], extra: ["retro"], ok: false };
  const text = renderReport({ diff: NO_DIFF, deny });
  assert.match(text, /pr/);
  assert.match(text, /retro/);
  assert.doesNotMatch(text, /差分なし/);
});

// --- spec-kit 向けの一般化 ---
import { speckitSkillName, speckitExtensionName } from "../scripts/lib/upstream.mjs";

test("speckitSkillName はコマンドのファイル名から、インストールされるスキル名を作る", () => {
  assert.equal(speckitSkillName("templates/commands/specify.md"), "speckit-specify");
});

test("speckitSkillName は .md 以外のファイルを null にする", () => {
  assert.equal(speckitSkillName("templates/commands/README.txt"), null);
});

test("speckitExtensionName は拡張のディレクトリ名に ext: を付ける", () => {
  assert.equal(speckitExtensionName("github"), "ext:github");
});

test("checkDeny は prefix と namePrefix を指定して、プロジェクトのスキルの deny を見られる", () => {
  const ledger = { skills: { "speckit-implement": { status: "deny" }, "speckit-plan": { status: "use" } } };
  const opts = { prefix: "Skill(", namePrefix: "speckit-" };
  assert.deepEqual(checkDeny(ledger, [], opts).missing, ["speckit-implement"]);
  assert.deepEqual(checkDeny(ledger, ["Skill(speckit-implement)"], opts).ok, true);
});

test("checkDeny は namePrefix 外の deny を無視する（他のプラグインの deny を extra にしない）", () => {
  const ledger = { skills: { "speckit-plan": { status: "use" } } };
  const deny = ["Skill(mattpocock-skills:tdd)", "Skill(superpowers:brainstorming)"];
  const r = checkDeny(ledger, deny, { prefix: "Skill(", namePrefix: "speckit-" });
  assert.deepEqual([r.missing, r.extra], [[], []]);
});

test("checkDeny は台帳で止めないスキルを deny している場合、extra に出す（spec-kit）", () => {
  const ledger = { skills: { "speckit-plan": { status: "use" } } };
  const r = checkDeny(ledger, ["Skill(speckit-plan)"], { prefix: "Skill(", namePrefix: "speckit-" });
  assert.deepEqual(r.extra, ["speckit-plan"]);
});

test("checkDeny は namePrefix 外の台帳エントリ（拡張など）を、止める対象に含めない", () => {
  const ledger = { skills: { "ext:bug": { status: "deny" }, "speckit-plan": { status: "use" } } };
  const r = checkDeny(ledger, [], { prefix: "Skill(", namePrefix: "speckit-" });
  assert.deepEqual(r.missing, []);
});

// --- スキルのディレクトリの解決 ---
import { resolveSkillDirs } from "../scripts/lib/upstream.mjs";

test("resolveSkillDirs は plugin.json に skills があれば、その一覧を ./ 抜きで返す", () => {
  const manifest = { skills: ["./skills/engineering/tdd", "./skills/productivity/grilling"] };
  assert.deepEqual(resolveSkillDirs(manifest, []), ["skills/engineering/tdd", "skills/productivity/grilling"]);
});

test("resolveSkillDirs は skills が無ければ、skills/ 直下のディレクトリを返す", () => {
  const listing = [
    { type: "dir", path: "skills/brainstorming" },
    { type: "file", path: "skills/README.md" },
    { type: "dir", path: "skills/writing-plans" },
  ];
  assert.deepEqual(resolveSkillDirs({}, listing), ["skills/brainstorming", "skills/writing-plans"]);
});

// --- レビュー指摘への対応 ---
test("parseSkill は name が無い frontmatter を拒否する", () => {
  assert.throws(() => parseSkill("---\ndescription: x\n---\n本文"), /name/);
});

import { applyRefresh } from "../scripts/lib/upstream.mjs";

const REFRESH_OPTS = { date: "2026-12-12", version: "v9.9.9" };
const baseLedger = () => ({
  checkedAt: null,
  checkedVersion: null,
  skills: {
    retro: { status: "use", reason: "r", hash: "old", manualOnly: true },
    tdd: { status: "deny", reason: "t", hash: "old2", manualOnly: false },
    gone: { status: "ignore", reason: "g", hash: "oldg", manualOnly: true },
  },
});

test("applyRefresh はハッシュと manualOnly を上流の値に更新する", () => {
  const r = applyRefresh(baseLedger(), { retro: up("new", false), tdd: up("new2", true) }, REFRESH_OPTS);
  assert.deepEqual([r.skills.retro.hash, r.skills.retro.manualOnly], ["new", false]);
  assert.deepEqual([r.skills.tdd.hash, r.skills.tdd.manualOnly], ["new2", true]);
});

test("applyRefresh は区分（status）と理由を変えない", () => {
  const r = applyRefresh(baseLedger(), { retro: up("new"), tdd: up("new2") }, REFRESH_OPTS);
  assert.deepEqual([r.skills.retro.status, r.skills.retro.reason], ["use", "r"]);
  assert.deepEqual([r.skills.tdd.status, r.skills.tdd.reason], ["deny", "t"]);
});

test("applyRefresh は台帳にない上流スキルを追加しない（区分を決めるのは人間）", () => {
  const r = applyRefresh(baseLedger(), { retro: up("n"), tdd: up("n"), brandnew: up("x") }, REFRESH_OPTS);
  assert.equal("brandnew" in r.skills, false);
});

test("applyRefresh は上流から消えたスキルの台帳エントリを残す", () => {
  const r = applyRefresh(baseLedger(), { retro: up("n"), tdd: up("n") }, REFRESH_OPTS);
  assert.deepEqual(r.skills.gone, baseLedger().skills.gone);
});

test("applyRefresh は確認日と、版が分かれば確認した版を記録する", () => {
  const r = applyRefresh(baseLedger(), { retro: up("n"), tdd: up("n") }, REFRESH_OPTS);
  assert.deepEqual([r.checkedAt, r.checkedVersion], ["2026-12-12", "v9.9.9"]);
});

test("applyRefresh は版が不明（null）のとき、確認した版を上書きしない", () => {
  const ledger = { ...baseLedger(), checkedVersion: "v1.0.0" };
  const r = applyRefresh(ledger, { retro: up("n"), tdd: up("n") }, { date: "2026-12-12", version: null });
  assert.equal(r.checkedVersion, "v1.0.0");
});

test("applyRefresh は渡された台帳を書き換えない", () => {
  const ledger = baseLedger();
  applyRefresh(ledger, { retro: up("new"), tdd: up("new2") }, REFRESH_OPTS);
  assert.deepEqual(ledger, baseLedger());
});

// --- 参考の変化（止める・対象外のスキルの変化。--refresh が、報告なしで確定してしまうもの） ---

test("diffLedger は止める・対象外のスキルの本文変化を、quietChanged に出す（drift にはしない）", () => {
  const ledger = {
    skills: { tdd: entry("deny", "old"), triage: entry("ignore", "old"), retro: entry("use", "old"), same: entry("deny", "h") },
  };
  const r = diffLedger(ledger, { tdd: up("new"), triage: up("new"), retro: up("old"), same: up("h") });
  assert.deepEqual(r.quietChanged.sort(), ["tdd", "triage"]);
  assert.deepEqual(r.changed, []);
  assert.equal(r.drift, false);
});

test("diffLedger は use・internal の本文変化を、quietChanged に入れない（changed に出る）", () => {
  const ledger = { skills: { retro: entry("use", "old"), grilling: entry("internal", "old") } };
  const r = diffLedger(ledger, { retro: up("new"), grilling: up("new") });
  assert.deepEqual(r.quietChanged, []);
  assert.deepEqual(r.changed.sort(), ["grilling", "retro"]);
});

test("diffLedger は止めるスキルの呼び出し方の変化を、quietInvocationChanged に出す（drift にはしない）", () => {
  const ledger = { skills: { tdd: entry("deny", "h", true), triage: entry("ignore", "h", true) } };
  const r = diffLedger(ledger, { tdd: up("h", false), triage: up("h", false) });
  assert.deepEqual(r.quietInvocationChanged, ["tdd"]);
  assert.deepEqual(r.invocationChanged, ["triage"]);
});

test("diffLedger は差分が無ければ、参考の変化も空にする", () => {
  const r = diffLedger({ skills: { tdd: entry("deny", "h") } }, { tdd: up("h") });
  assert.deepEqual([r.quietChanged, r.quietInvocationChanged], [[], []]);
});

test("renderReport は、参考の変化を、名前と、--refresh で確定される旨つきで出し、「差分なし」とは出さない", () => {
  const diff = { ...NO_DIFF, quietChanged: ["code-review"], quietInvocationChanged: ["implement"] };
  const text = renderReport({ diff, deny: NO_DENY });
  assert.match(text, /止める・対象外のスキルで、本文が変わったもの（参考）/);
  assert.match(text, /`code-review`/);
  assert.match(text, /止めるスキルで、呼び出し方が変わったもの（参考）/);
  assert.match(text, /`implement`/);
  assert.match(text, /--refresh.*確定/s);
  assert.doesNotMatch(text, /差分なし/);
});

test("renderReport は、参考の変化が無いとき、その見出しを出さない", () => {
  assert.doesNotMatch(renderReport({ diff: NO_DIFF, deny: NO_DENY }), /参考/);
});
