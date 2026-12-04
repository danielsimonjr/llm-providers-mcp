import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Shared by scripts/bundle.mjs (writes the committed bundles) and
// scripts/check-bundle-content.mjs (writes a temporary copy and compares bytes).
// One TARGETS list and one set of build options, so the check cannot drift from the build.

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// Both committed bundles had NO build script and no bundler dependency, so the shipped
// artifacts were UNREPRODUCIBLE: a source fix could land while the plugins kept serving
// whatever was committed, and no gate would object because the tests run against src/.
//
// Flags recovered from the shipped artifacts rather than guessed:
//   __commonJS / __toESM helpers  -> esbuild, bundle: true
//   line-2 createRequire banner   -> format esm, platform node, this exact shim
//   line-1 shebang                -> each entry is a bin
export const TARGETS = [
  { entry: "src/gemini/index.ts", out: "plugins/llm-gemini/bundle/index.mjs", models: "plugins/llm-gemini/models.yaml" },
  { entry: "src/openai/index.ts", out: "plugins/llm-openai/bundle/index.mjs", models: "plugins/llm-openai/models.yaml" },
];

// NO SHEBANG IN THE BANNER. Both entries already start with one and esbuild preserves it;
// a second emits `#!/usr/bin/env node` on line 2, which is a syntax error, not a comment.
const banner =
  "import { createRequire as __createRequire } from 'node:module';" +
  "import { fileURLToPath as __fileURLToPath } from 'node:url';" +
  "import { dirname as __dirnameOf } from 'node:path';" +
  "const require = __createRequire(import.meta.url);" +
  "const __filename = __fileURLToPath(import.meta.url);" +
  "const __dirname = __dirnameOf(__filename);";

// `debug` loads supports-color inside a try block as an OPTIONAL peer. It is not in the lockfile,
// so esbuild resolved it from a folder above the repository (the home folder of the machine that
// built the bundle), and the shipped bytes depended on that machine. Left external, the bundle
// keeps a runtime `require` that fails inside that try block, so debug falls back to its default
// stderr colours. Only the colouring of DEBUG output changes.
const EXTERNAL = ["supports-color"];

// Writes every target below outputRoot, keeping each target's relative path.
// Module comments in the output are relative to absWorkingDir (the repository), so the
// output folder depth does not change the bytes.
export async function buildBundles(outputRoot) {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
  for (const { entry, out, models } of TARGETS) {
    // The shipped models file sits beside each bundle: a plugin install holds the plugin folder only.
    mkdirSync(dirname(join(outputRoot, models)), { recursive: true });
    copyFileSync(join(REPO_ROOT, "models.yaml"), join(outputRoot, models));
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
      // One repo, two shipped plugins. Both take their version from THIS package.json.
      define: { __PKG_VERSION__: JSON.stringify(pkg.version) },
    });
    console.log(`bundled ${entry} -> ${out} (version ${pkg.version})`);
  }
}
