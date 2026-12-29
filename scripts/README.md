# Scripts

Build and verification scripts. Run them through `package.json`; do not invoke
them by path unless you need an argument the script exposes.

| Script | npm script | What it does |
|---|---|---|
| `bundle.mjs` | `bun run bundle` | Builds both plugin bundles with esbuild and writes them to `plugins/*/bundle/index.mjs`. Copies the root `models.yaml` beside each bundle. Optional argument: an output root other than the repository root. |
| `bundle-lib.mjs` | — | Shared module. Holds `REPO_ROOT`, the `TARGETS` list (entry, bundle output, models copy) and the esbuild options, so the build and the check below cannot drift apart. Not run on its own. |
| `check-bundle-content.mjs` | `bun run check:bundle-content` | Builds into a temporary folder and fails when a committed bundle is not the byte-exact output. Never writes the committed files. CI runs this step after the build. |

All three run under Bun. The bundles they produce launch under Node.
