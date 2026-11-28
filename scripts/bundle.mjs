import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Both committed bundles had NO build script and no bundler dependency, so the shipped
// artifacts were UNREPRODUCIBLE: a source fix could land while the plugins kept serving
// whatever was committed, and no gate would object because the tests run against src/.
//
// Flags recovered from the shipped artifacts rather than guessed:
//   __commonJS / __toESM helpers  -> esbuild, bundle: true
//   line-2 createRequire banner   -> format esm, platform node, this exact shim
//   line-1 shebang                -> each entry is a bin
//
// Usage: bun scripts/bundle.mjs [outputRoot]
//   outputRoot defaults to the repository root, so the committed bundles are rewritten in place.
//   The content check passes a temporary directory and compares the result with the committed files.
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const outputRoot = process.argv[2] ?? REPO_ROOT;

const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));

// NO SHEBANG IN THE BANNER. Both entries already start with one and esbuild preserves it;
// a second emits `#!/usr/bin/env node` on line 2, which is a syntax error, not a comment.
const banner =
  "import { createRequire as __createRequire } from 'node:module';" +
  "import { fileURLToPath as __fileURLToPath } from 'node:url';" +
  "import { dirname as __dirnameOf } from 'node:path';" +
  "const require = __createRequire(import.meta.url);" +
  "const __filename = __fileURLToPath(import.meta.url);" +
  "const __dirname = __dirnameOf(__filename);";

// One repo, two shipped plugins. Both take their version from THIS package.json, which is
// the point: the versions previously lived in three places (here and each plugin.json) with
// nothing comparing them, and the servers reported 2.0.0 while the manifests said 2.1.1.
const TARGETS = [
  { entry: "src/gemini/index.ts", out: "plugins/llm-gemini/bundle/index.mjs" },
  { entry: "src/openai/index.ts", out: "plugins/llm-openai/bundle/index.mjs" },
];

// `debug` loads supports-color inside a try block as an OPTIONAL peer. It is not in the lockfile,
// so esbuild resolved it from a folder above the repository (the home folder of the machine that
// built the bundle), and the shipped bytes depended on that machine. Left external, the bundle
// keeps a runtime `require` that fails inside that try block, so debug falls back to its default
// stderr colours. Only the colouring of DEBUG output changes.
const EXTERNAL = ["supports-color"];

for (const { entry, out } of TARGETS) {
  await build({
    absWorkingDir: REPO_ROOT,
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    banner: { js: banner },
    outfile: join(outputRoot, out),
    external: EXTERNAL,
    logLevel: "warning",
    define: { __PKG_VERSION__: JSON.stringify(pkg.version) },
  });
  console.log(`bundled ${entry} -> ${out} (version ${pkg.version})`);
}
