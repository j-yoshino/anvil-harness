# Specification Quality Checklist: anvil-harness の更新確認スキル

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-15
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- 「実装の細部が無い」は、ファイル名、コマンド、取得の方法を、`spec.md` に書かないことで満たした。残っている実装寄りの語は次の3つで、いずれも利用者から見える名前か、環境の前提である。
  - `setup`（利用者が実行するスキルの名前）
  - `main` ブランチ（最新の版の定義。用語集の「最新の版」）
  - Node（前提の節で、新しい前提にならないことを述べるだけ）
- 「非技術者向け」は、読み手が、`anvil-harness` を導入先で使う開発者であることを前提にした。
- 用語は、`GLOSSARY.md` の4つ（導入済みの版、最新の版、変更履歴、再実行が要る）で統一した。「現在の版」「リポジトリの版」「リリースノート」は使っていない。
- 決まっていなかった3点（同じ・新しいときの表示、変更履歴の書式の細部、取得の失敗の扱い）は、既定値を前提の節に書いた。`/speckit-clarify` で見直せる。
- 憲法（`.specify/memory/constitution.md`）は、空のテンプレートのまま。憲法との整合は、検証できていない。
