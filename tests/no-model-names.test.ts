import { describe, it, expect } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseModelsFile } from "../src/shared/models-file.js";

const ROOT = join(import.meta.dir, "..");
/** The folders whose files must not hold a model name. The test files and the bundles are outside. */
const SCANNED = ["src", "tools", "scripts"];

/** The name shapes of a model: o1, o3-mini, gpt-..., gemini-..., claude-..., and name:tag with a digit. */
const SHAPES: RegExp[] = [
  /\bo\d+(?:-[a-z][a-z0-9]*)*\b/i,
  /\bgpt-/i,
  /\bgemini-(?:\d|pro|flash|ultra|nano)/i, // role and server names such as gemini-quick are not model names
  /\bclaude-/i,
  /\b[a-z][a-z0-9._-]*:\d[a-z0-9._-]*/i,
];

/** The reasons that `text` holds a model name: a value of `values`, or a name of one of the shapes. */
export function findModelNames(text: string, values: string[]): string[] {
  const hits: string[] = [];
  for (const v of values) if (text.includes(v)) hits.push(`value ${v}`);
  for (const re of SHAPES) {
    const m = re.exec(text);
    if (m) hits.push(`shape ${m[0]}`);
  }
  return hits;
}

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("no model name in non-test source", () => {
  const shipped = parseModelsFile(readFileSync(join(ROOT, "models.yaml"), "utf8"), "models.yaml");
  const values = Object.values(shipped.roles).map((r) => r.model);

  it("the scanner finds a name of every shape, also one that is in no list", () => {
    expect(findModelNames('const m = "o1";', values)).not.toEqual([]);
    expect(findModelNames('const m = "o4-mini";', [])).not.toEqual([]);
    expect(findModelNames('const m = "gpt-9";', [])).not.toEqual([]);
    expect(findModelNames('const m = "gemini-9-ultra";', [])).not.toEqual([]);
    expect(findModelNames('const m = "claude-9";', [])).not.toEqual([]);
    expect(findModelNames('const m = "newmodel:7b";', [])).not.toEqual([]);
    expect(findModelNames('const m = "a-value-from-the-file";', ["a-value-from-the-file"])).not.toEqual([]);
    expect(findModelNames("const total = count + 1;", values)).toEqual([]);
  });

  it("src, tools and scripts hold no model name", () => {
    const hits: string[] = [];
    for (const dir of SCANNED) {
      for (const p of files(join(ROOT, dir))) {
        for (const h of findModelNames(readFileSync(p, "utf8"), values)) hits.push(`${p}: ${h}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("the shipped copies of models.yaml", () => {
  it("each plugin copy has the bytes of the root file", () => {
    const root = readFileSync(join(ROOT, "models.yaml"));
    for (const p of ["llm-gemini", "llm-openai"]) {
      expect(readFileSync(join(ROOT, "plugins", p, "models.yaml")).equals(root)).toBe(true);
    }
  });
});
