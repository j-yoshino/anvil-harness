// セッション開始時に、開発フローの規則を additionalContext として注入する。
// プラグインに CLAUDE.md を同梱しても読み込まれないため、hook で代替している。
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "context", "flow.md");
const additionalContext = fs.readFileSync(file, "utf8");

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext },
  })
);
