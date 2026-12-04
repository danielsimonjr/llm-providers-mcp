import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Write a small models file with fixture names and return its path. */
export function writeFixtureModels(): string {
  const path = join(mkdtempSync(join(tmpdir(), "fixture-models-")), "models.yaml");
  writeFileSync(
    path,
    [
      "schema: 1",
      "hosts:",
      "  openai: { provider: openai }",
      "  google: { provider: google }",
      "roles:",
      '  openai-quick: { model: "gpt-4o-mini", host: openai }',
      '  openai-reasoning: { model: "o3-mini", host: openai }',
      '  openai-reasoning-fallback: { model: "o4-mini", host: openai }',
      '  gemini-quick: { model: "gemini-2.5-flash", host: google }',
      '  gemini-reasoning: { model: "gemini-2.5-pro", host: google }',
      "",
    ].join("\n"),
  );
  return path;
}
