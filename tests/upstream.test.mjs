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
