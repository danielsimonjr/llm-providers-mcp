# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security

- `@openai/agents` ^0.23.2 (was ^0.1.0) clears the high zod advisory (GHSA for zod <4.6.6): 0.1.x pinned zod 3.25.76, and no zod 3 release is patched. The code uses only `Agent` and `run`, unchanged in 0.23. An in-range refresh clears the MCP SDK and @hono/node-server advisories. The rebuilt llm-openai bundle is 6.1 MB (was 2.4 MB) and answers `initialize` in about 320 ms (was 450 ms).


### Changed

- The companion-skills plan in `docs/superpowers/plans` names repositories by the placeholder `<workspace>`. The plan held the home-folder paths of one machine.

## [2.3.0] - 2026-12-03

### Added

- **`models.yaml` holds the model of each role.** The five roles are `openai-quick`, `openai-reasoning`, `openai-reasoning-fallback`, `gemini-quick` and `gemini-reasoning`. The file ships beside each plugin bundle and at the repository root. `LLM_PROVIDERS_MODELS_FILE` names a different file. The servers read the file at the start of each request. The existing variables (`OPENAI_QUICK_MODEL` and the others) still override a role. The plugin `.mcp.json` files set no model variable, and `openai-reasoning` is `o3`, the value the OpenAI plugin used, so a model change is an edit of the file. The reader tests use neutral fixture names. The README has a setup step that tells a new user to configure `models.yaml`. The reader looks up hosts and roles by own keys only, so a name such as `constructor` is not found by inheritance. A missing or invalid file, or a missing role, is an error that names the role and the path. The source holds no model name as a default. The `yaml` package (2.9.1) is bundled. `bun run bundle` copies the file beside each bundle.

### Changed

- **Behaviour change: the default OpenAI reasoning model is now `o3`, not `o3-mini`.** The OpenAI plugin already set `OPENAI_REASONING_MODEL=o3` in its `.mcp.json`, so the plugin does not change. A user who runs the server without the plugin and sets no variable now gets `o3`. The README and the skill texts say `o3`.

- A test reads every model value of `models.yaml` and fails when a model name, or a name of the shapes `o<digits>`, `gpt-`, `gemini-<digit or family>`, `claude-` and `name:tag`, appears in `src`, `tools` or `scripts`. A second test fails when a plugin copy of `models.yaml` differs from the root file.

### Fixed

- **No test sends a request to the model API.** `tests/invalid-args.test.ts` sent one real request to the OpenAI API with a dummy key. It now talks to a local fake server through `OPENAI_BASE_URL`.

## [2.2.1] - 2026-11-28

### Changed

- **The plugin bundles no longer embed `has-flag`.** The `llm-gemini` and `llm-openai` bundles are rebuilt without it. They also no longer embed `supports-color` from outside the repository, so debug stderr colours change only when `DEBUG` is set.

- CI rebuilds both plugin bundles from source and fails when a committed bundle differs by one byte (`bun run check:bundle-content`, on Ubuntu and Windows).

- **CI job names no longer carry the Bun version.** The `test` job in `.github/workflows/ci.yml` now has the explicit name `test (${{ matrix.os }})`, so a Bun bump no longer renames the required checks. The required names are `test (ubuntu-latest)` and `test (windows-latest)`.

## [2.2.0] - 2026-09-22

> Also carries **2.1.3** (bundle rebuild from a clean tree, 2026-08-22), which shipped
> without a section of its own.

### Fixed

- **`tools/call` now enforces the argument contract each tool already declares.**
  `buildToolServer` dispatched straight to the handler, so every tool's
  `required` and `additionalProperties: false` were advertised to clients and
  never checked. A caller that passed `query:` where the schema requires
  `prompt:` therefore reached the vendored provider SDK with `undefined`, and the
  SDK reported `originalInput is not iterable` -- its own vocabulary naming our
  bug, which points a reader into a bundled dependency instead of at the call
  site. Invalid calls are now refused with `kind: "invalid_request"` and a
  message that names the offending argument and lists the accepted ones. A
  misnamed argument makes both faults true at once (the required field is absent
  AND an unrecognised one was supplied), so the message reports both -- naming
  only one hides the half that tells the caller what to type.
  The guard lives in the shared layer, so it covers **both** providers and every
  tool added later; a per-tool patch in one provider would have left the same
  hole everywhere else. Validation runs before any network call, so a malformed
  call costs no tokens.

### Added

- `ToolServerConfig.provider` -- the provider name (`openai`, `gemini`) as it
  appears in error responses, distinct from `name` (the *server* name,
  `openai-mcp`). It was previously reachable only inside the `classify` closure,
  so any error path that did not go through `classify` had no correct way to
  spell it.

### Changed

- **TypeScript raised to `^7.0.2` and Bun pinned to 1.4.2.** Part of the fleet move to
  the current releases of both. `packageManager`, `engines.bun` and the CI workflow
  move together -- a version the manifest declares but CI does not install is a pin
  that enforces nothing.
- **TypeScript-on-Bun toolchain.** Development and CI now use Bun end-to-end:
  `bun install`, `bun test` (`bun:test` replaces Vitest), `bun run typecheck` /
  `build` / `bundle`. `engines.bun` is `>=1.4.0`. Shipped MCP servers and Claude
  Code plugin launches remain on **Node** (`command: node`, smoke tests spawn
  `node dist/...`) — Bun is the TypeScript package manager, script driver, and
  test runner, not the long-lived stdio runtime.
- Docs (`README`, `CONTRIBUTING`, `docs/architecture`) updated off the stale
  npm/Python wording to match the TypeScript layout under `src/`.
- **MCP 2026-07-28 (informally "MCP 2.0") support.** Upgraded from
  `@modelcontextprotocol/sdk` v1.x to `@modelcontextprotocol/server` v2.x and
  `@modelcontextprotocol/core` v2.x. Both servers now start via `serveStdio`, which
  negotiates the protocol era per connection: legacy clients using the `initialize`
  handshake continue to work, and modern clients using the per-request `_meta` envelope
  (protocol revision `2026-07-28`) are served statelessly as required by the new spec.
  Shared tool-server wiring lives in `src/shared/mcp-server.ts`.
- **Tests cover both protocol eras.** `tests/smoke.test.ts` exercises `tools/list`
  over legacy `initialize` and over a modern opening message with the required
  `io.modelcontextprotocol/*` envelope keys.

## [2.1.2] - 2026-08-16

### Fixed (2026-08-16)

- **Both servers reported themselves as `2.0.0` while shipping as `2.1.1`.** The version lived
  in **four** places — `package.json`, each plugin's `plugin.json`, and a string literal in each
  entry point — with nothing comparing them. The manifests moved to 2.1.1 and everything else
  stayed behind. `serverInfo.version` is the field used to prove a deploy landed, so while it
  disagreed with the manifest a stale deploy and a healthy one were indistinguishable.
  `package.json` is now the single source (bumped to **2.1.2**) and the version is injected at
  build time via `src/shared/version.ts`. One shared module, not one declaration per entry,
  because two entries writing the same constant is the shape that caused the drift.
- **`tests/version-consistency.test.ts` pins it.** Asserts each `plugin.json` equals
  `package.json` and that neither entry contains a hardcoded semver in its `Server()`
  constructor. Mutation-proven: drifting one manifest to 2.1.0 failed the gate by name;
  restoring returned 5 passed.

### Added (2026-08-16)

- **`scripts/bundle.mjs` — the shipped artifacts are reproducible again.** Both
  `plugins/*/bundle/index.mjs` were committed with **no build script and no bundler
  dependency**, so a source fix could land while the plugins kept serving whatever was
  committed, and no gate would notice because the tests run against `src/`. Rebuilding was a
  prerequisite for fixing the version at all. Flags recovered from the shipped artifacts rather
  than guessed: the `__commonJS`/`__toESM` helpers name esbuild, the line-2 `createRequire`
  banner names the format and shim, the line-1 shebang names each entry as a bin. The banner
  deliberately emits **no** shebang — both entries already have one, and a second is a syntax
  error on line 2.
  - Verified by **executing** both rebuilt bundles over MCP stdio: `gemini-mcp 2.1.2` and
    `openai-mcp 2.1.2`, three tools each. 67 tests pass.

### Security (2026-08-04)

Lock-only via `npm update`; no manifest changed. Transitive dependencies of the
MCP SDK / server stack:

- `ip-address` -> 10.4.0 (1 high + 2 medium; needed 10.3.1)
- `hono` -> 4.13.0 (medium; needed 4.12.34)
- `fast-uri` -> 3.1.5 (high; needed 3.1.5)

Only the packages present in this repo's tree are listed above by the resolver;
`npm audit` reports 0 vulnerabilities. Verified with `npm ci` plus this repo's
own build and test scripts.


### Security (2026-08-03)

- `@hono/node-server` 1.19.x -> 2.0.12 (medium, needs 2.0.5), via
  `@modelcontextprotocol/sdk` 1.29.0 -> 1.30.0.

The hono fix required an indirection: the MCP SDK pinned `@hono/node-server`
to `^1.19.9`, so no in-range update could reach 2.x. SDK 1.30.0 widened that
to `^1.19.9 || ^2.0.5` and is itself inside the existing SDK range, so the
fix is lock-only — no manifest change.


### Added
- Companion `openai` (`llm-openai:openai`, `/openai`) and `gemini`
  (`llm-gemini:gemini`, `/gemini`) skills consolidating the
  askOpenAI/askOpenAIPro and askGemini/askGeminiPro commands; commands
  unchanged. Both sub-plugins bumped to 2.1.0.
- **Fast-follow:** the `openai` and `gemini` skills now reference the
  plugin-prefixed tool names (`mcp__plugin_llm-openai_llm-openai__*`,
  `mcp__plugin_llm-gemini_llm-gemini__*`) plus a `ToolSearch` bootstrap
  line for fetching schemas when a tool isn't loaded, and drop the old
  askOpenAI/askOpenAIPro and askGemini/askGeminiPro command-name routing
  hints in favor of naming the routing condition directly. Both
  sub-plugins bumped to 2.1.1.
- **OpenAI reasoning fallback (o3 → o4-mini).** `openai_reasoning_query` and
  `openai_agent_run` now retry once on a cheaper, higher-rate-limit fallback model
  when the primary reasoning model returns a 429 (rate-limit OR insufficient-quota).
  The fallback model is `OPENAI_REASONING_FALLBACK_MODEL` (default `o4-mini`); the
  response's `usage.fallback_from` records the primary model when a fallback was
  used. Keeps reasoning available when o3 is throttled or tier-gated; a
  fully-exhausted account credit pool still surfaces `insufficient_quota` from both.
- New `insufficient_quota` `ErrorKind`, classified BEFORE `rate_limit` (OpenAI's
  quota 429 also contains "429"). It is a billing condition — not a transient
  throttle — so it is labelled distinctly (retries/backoff can't clear it).

## [2.0.0] - 2026-05-30

### Changed
- **Rewrote both MCP servers (llm-gemini, llm-openai) from Python to TypeScript.**
  Runtime is now Node >=24 via `dist/gemini/index.js` and `dist/openai/index.js`;
  no Python venv or editable install required. Tool names, input schemas, system
  prompts/instructions, model defaults, token/thinking budgets, the
  `OPENAI_REASONING_MODEL` override, and the `{ok,...,data}` / `{ok:false,error}`
  response shapes are preserved.
- SDKs: `@google/genai` (Gemini) and `@openai/agents` (OpenAI), replacing the
  Python `google-genai` and `openai-agents`.
- MCP wiring uses the low-level `@modelcontextprotocol/sdk` `Server` with a
  `TOOLS`/`HANDLERS` pattern (matching the sibling gmail-mcp / time-mcp repos).

### Known limitations
- `openai_*` tool responses currently return an empty `usage` object:
  `@openai/agents@0.1.11` does not expose token usage at the probed
  `result.state.context.usage` path. Responses are otherwise correct; usage is
  best-effort metadata. Gemini usage is unaffected. (Tracked for a follow-up.)

### Removed
- Python implementation (`servers/`, `shared/`, `pyproject.toml`, `uv.lock`).

## [Pre-2.0.0 — Python era] - 2026-05-07

> These entries predate the 2.0.0 TypeScript rewrite (2026-05-30), which
> removed the Python implementation they describe. Preserved here for history.

### Added

- Slash commands `/askGemini`, `/askGeminiPro`, `/askOpenAI`, and
  `/askOpenAIPro` in `.claude/commands/`. The base commands invoke the
  quick-model tools; the `*Pro` variants invoke the reasoning-model tools.
  Each command's response includes a model-name footer.
- `servers/gemini_mcp/client.py::_build_config` — extracted helper that
  constructs `GenerateContentConfig` with `thinking_config` and
  `temperature` set. Unit-tested via `tests/test_gemini_client.py`
  (6 tests, no network).
- `generate()` now also surfaces `thoughts_tokens` and `finish_reason`
  in the usage dict for debugging silent-truncation cases.

### Fixed

- **Gemini empty-response / silent-truncation bug.** With no
  `thinking_config` set and `max_output_tokens=4096`, Gemini 2.5 Pro
  silently returned `response.text == ""` because dynamic thinking
  consumed the entire output budget (finish_reason=MAX_TOKENS). Per
  the official [Gemini thinking docs](https://ai.google.dev/gemini-api/docs/thinking),
  Pro cannot disable thinking but accepts a budget cap; Flash supports
  `thinking_budget=0` to disable entirely. `gemini_quick_query` (Flash)
  now sets `thinking_budget=0, max_output_tokens=8192`;
  `gemini_reasoning_query` (Pro) sets `thinking_budget=8192,
  max_output_tokens=32768`. Both also set `temperature=0.2` for
  deterministic technical reasoning. References:
  [googleapis/python-genai#811](https://github.com/googleapis/python-genai/issues/811),
  [googleapis/python-genai#782](https://github.com/googleapis/python-genai/issues/782).

### Changed

- `servers/openai_mcp/agent.py::run_agent` now extracts token usage from
  `result.context_wrapper.usage` (the correct location in
  `openai-agents` 0.14.1) instead of looking for a top-level
  `result.usage`. Output now includes `input_tokens`, `output_tokens`,
  `total_tokens`, `requests`, and optionally `reasoning_tokens` /
  `cached_tokens` when the SDK reports them.
- GitHub Actions CI workflow activated at `.github/workflows/ci.yml`
  (moved from the staging location at `docs/ci.yml.example`). Runs on
  every push and PR to `main`.

## [0.1.0] - 2026-04-17

### Added

- Initial release.
- `servers/openai_mcp/` — MCP server wrapping the OpenAI Agents SDK
  (`openai-agents>=0.14`) with three tools: `openai_quick_query`,
  `openai_reasoning_query`, `openai_agent_run`.
- `servers/gemini_mcp/` — MCP server wrapping Google GenAI (`google-genai>=1.0`)
  with three tools: `gemini_quick_query`, `gemini_reasoning_query`,
  `gemini_multimodal_query`.
- `shared/` — cross-provider helpers for safe env-var loading
  (`secrets.py`), normalized error classification (`errors.py`), and
  uniform JSON response shape (`formatting.py`).
- `pyproject.toml` with optional extras `[openai]`, `[gemini]`, `[anthropic]`,
  `[dev]` so provider SDKs only install when requested.
- Phased build runbook (`LLM-Providers-MCP-Build-Runbook.md`) documenting
  every setup decision and the key-hygiene contract.
- MIT license.
- Contributor Covenant 2.1 code of conduct, CONTRIBUTING guide, SECURITY
  policy.
- GitHub Actions CI workflow prepared in `docs/ci.yml.example` but not
  activated in this release — activating it requires a `gh auth refresh
  -s workflow` token upgrade. Move to `.github/workflows/ci.yml` when
  ready.
- Issue and pull-request templates.

[Unreleased]: https://github.com/danielsimonjr/llm-providers-mcp/compare/v2.2.1...HEAD
[2.2.1]: https://github.com/danielsimonjr/llm-providers-mcp/compare/v2.2.0...v2.2.1
[2.0.0]: https://github.com/danielsimonjr/llm-providers-mcp/compare/v0.1.0...v2.0.0
[0.1.0]: https://github.com/danielsimonjr/llm-providers-mcp/releases/tag/v0.1.0
