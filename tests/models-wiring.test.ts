import { describe, it, expect, afterEach, mock } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildQuickAgent, reasoningModel, reasoningFallbackModel } from "../src/openai/agents.js";
import { makeHandlers } from "../src/gemini/tools.js";
import { MODELS_FILE_ENV, parseModelsFile } from "../src/shared/models-file.js";

const ROOT = join(import.meta.dir, "..");
const ENV_NAMES = [
  "OPENAI_QUICK_MODEL", "OPENAI_REASONING_MODEL", "OPENAI_REASONING_FALLBACK_MODEL",
  "GEMINI_QUICK_MODEL", "GEMINI_REASONING_MODEL", MODELS_FILE_ENV,
];

function modelsFile(names: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "wiring-"));
  const path = join(dir, "models.yaml");
  const roles = Object.entries(names)
    .map(([r, m]) => `  ${r}: { model: "${m}", host: h }`)
    .join("\n");
  writeFileSync(path, `schema: 1\nhosts:\n  h: { provider: openai }\nroles:\n${roles}\n`);
  return path;
}

afterEach(() => {
  for (const n of ENV_NAMES) delete process.env[n];
});

describe("shipped models.yaml", () => {
  const shipped = parseModelsFile(readFileSync(join(ROOT, "models.yaml"), "utf8"), "models.yaml");
  it("holds the five roles with their hosts", () => {
    expect(Object.keys(shipped.roles).sort()).toEqual([
      "gemini-quick", "gemini-reasoning", "openai-quick", "openai-reasoning", "openai-reasoning-fallback",
    ]);
    expect(shipped.roles["gemini-quick"]!.host).toBe("google");
    expect(shipped.roles["openai-quick"]!.host).toBe("openai");
  });
  it("is copied byte for byte beside each plugin bundle", () => {
    const root = readFileSync(join(ROOT, "models.yaml"));
    for (const p of ["llm-gemini", "llm-openai"]) {
      expect(readFileSync(join(ROOT, "plugins", p, "models.yaml")).equals(root)).toBe(true);
    }
  });
});

describe("models come from the file at each request", () => {
  it("openai agents read the role from the file named by the variable", () => {
    process.env[MODELS_FILE_ENV] = modelsFile({
      "openai-quick": "q-model", "openai-reasoning": "r-model", "openai-reasoning-fallback": "f-model",
    });
    expect(buildQuickAgent().model).toBe("q-model");
    expect(reasoningModel()).toBe("r-model");
    expect(reasoningFallbackModel()).toBe("f-model");
  });
  it("the tool variable wins over the file", () => {
    process.env[MODELS_FILE_ENV] = modelsFile({ "openai-quick": "q-model" });
    process.env.OPENAI_QUICK_MODEL = "env-model";
    expect(buildQuickAgent().model).toBe("env-model");
  });
  it("a missing role is an error that names the role and the path", () => {
    const path = modelsFile({ "openai-quick": "q-model" });
    process.env[MODELS_FILE_ENV] = path;
    expect(() => reasoningModel()).toThrow(/openai-reasoning/);
    expect(() => reasoningModel()).toThrow(path);
  });
  it("gemini handlers read the file on every call", async () => {
    const path = modelsFile({ "gemini-quick": "one" });
    process.env[MODELS_FILE_ENV] = path;
    const generate = mock(async () => ["t", {}] as [string, Record<string, unknown>]);
    const h = makeHandlers({ generate });
    expect(JSON.parse(await h.gemini_quick_query({ prompt: "p" })).model).toBe("one");
    writeFileSync(path, readFileSync(path, "utf8").replace("one", "two"));
    expect(JSON.parse(await h.gemini_quick_query({ prompt: "p" })).model).toBe("two");
  });
  it("gemini reports a missing role as a tool error, not a crash", async () => {
    process.env[MODELS_FILE_ENV] = modelsFile({ "gemini-quick": "one" });
    const h = makeHandlers({ generate: mock(async () => ["t", {}] as [string, Record<string, unknown>]) });
    const out = JSON.parse(await h.gemini_reasoning_query({ prompt: "p" }));
    expect(out.ok).toBe(false);
    expect(out.error.message).toMatch(/gemini-reasoning/);
  });
});

describe("no model name is a default in the source", () => {
  it("src holds no known model literal", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\b(gpt-[0-9]|o[0-9]-mini|o[34]\b|gemini-[0-9])/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(join(ROOT, "src"));
    expect(hits).toEqual([]);
  });
});
