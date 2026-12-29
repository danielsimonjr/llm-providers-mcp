# Documentation index

Active documents first, then the archive.

## Active

| Document | What it holds |
|---|---|
| [`architecture.md`](architecture.md) | Layers, module layout, response envelope, failure modes, security invariants. |
| [`../README.md`](../README.md) | Install, key setup, `models.yaml`, tool and command reference. |
| [`../CONTRIBUTING.md`](../CONTRIBUTING.md) | Development setup, tests, style, provider recipe, PR process. |
| [`../SECURITY.md`](../SECURITY.md) | Reporting, scope, and the four key-handling rules. |
| [`../CHANGELOG.md`](../CHANGELOG.md) | What shipped and why. |
| [`../CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md) | Contributor Covenant 2.1. |

Companion skills live with their plugins:
[`../plugins/llm-openai/skills/openai/`](../plugins/llm-openai/skills/openai/)
and [`../plugins/llm-gemini/skills/gemini/`](../plugins/llm-gemini/skills/gemini/).

Tool scripts live in [`../scripts/`](../scripts/) — see
[`../scripts/README.md`](../scripts/README.md).

## Archive

[`archive/`](archive/) holds completed plans, specs and task lists. Read them
for history only; the code has moved on.

| Archived file | Completed |
|---|---|
| [`archive/LLM-Providers-MCP-Build-Runbook.md`](archive/LLM-Providers-MCP-Build-Runbook.md) | Phased Python build. Superseded by the TypeScript v2.0.0 rewrite (`ee76548`, `5e86621`). |
| [`archive/2026-07-05-companion-skills-design.md`](archive/2026-07-05-companion-skills-design.md) | Design for the `openai` and `gemini` companion skills. |
| [`archive/2026-07-06-companion-skills.md`](archive/2026-07-06-companion-skills.md) | Implementation plan for the companion skills. |
| [`archive/todo.md`](archive/todo.md) | Single task: move every model name into `models.yaml` (PR #21). |
