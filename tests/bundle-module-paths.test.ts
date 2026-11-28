import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Gate: every committed plugin bundle resolves its modules inside this repository.
 *
 * esbuild writes each module's path as a comment above the module. A path that starts with
 * `../` or a drive letter was resolved OUTSIDE the repository, for example from the home
 * folder of the machine that ran the build. Such a bundle cannot be rebuilt on another machine
 * to the same bytes, so the content check would fail there for a reason that is not a code change.
 *
 * Allowed prefixes: `src/` (this repo) and `node_modules/` (the locked dependencies).
 */

const ROOT = join(import.meta.dir, "..");
const BUNDLES = [
  "plugins/llm-gemini/bundle/index.mjs",
  "plugins/llm-openai/bundle/index.mjs",
] as const;
const ALLOWED_PREFIXES = ["src/", "node_modules/"];

function modulePaths(source: string): string[] {
  const paths: string[] = [];
  for (const line of source.split("\n")) {
    // esbuild module comments end in a source extension; other comments (for example
    // `// @__NO_SIDE_EFFECTS__`) are annotations, not paths.
    const match = /^\/\/ (\S+\.(?:m|c)?[jt]sx?)$/.exec(line);
    if (match) paths.push(match[1]);
  }
  return paths;
}

describe("bundle module paths", () => {
  for (const rel of BUNDLES) {
    it(`${rel} resolves every module inside the repository`, () => {
      const paths = modulePaths(readFileSync(join(ROOT, rel), "utf8"));
      expect(paths.length).toBeGreaterThan(0);
      const outside = paths.filter(
        (p) => !ALLOWED_PREFIXES.some((prefix) => p.startsWith(prefix)),
      );
      expect(outside).toEqual([]);
    });
  }
});
