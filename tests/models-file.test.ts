import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "bun:test";

import {
  MODELS_FILE_ENV,
  ModelsFileError,
  modelFor,
  parseModelsFile,
  readModelsFile,
  resolveModelsPath,
  shippedModelsPath,
  resolveRole,
} from "../src/shared/models-file.js";

const GOOD = `
schema: 1
hosts:
  local: { provider: ollama, url: "http://ollama.example:11434" }
  cloud: { provider: anthropic }
roles:
  chat:   { model: "llama3.2:3b", num_ctx: 131072, host: local }
  vision: { model: "nomic-embed-text", num_ctx: 8192, host: local }
  review: { model: "claude-opus-5-5", host: cloud }
`;

/** The reason of the error that `text` gives, or fail when it gives none. */
function reasonOf(text: string): string {
  try {
    parseModelsFile(text, "X:/models.yaml");
  } catch (err) {
    assert.ok(err instanceof ModelsFileError, `not a ModelsFileError: ${String(err)}`);
    assert.equal(err.path, "X:/models.yaml");
    assert.ok(err.message.includes("X:/models.yaml"), "the message names the path");
    return err.reason;
  }
  assert.fail("the text was accepted");
}

test("a valid file gives its hosts and roles", () => {
  const f = parseModelsFile(GOOD, "X:/models.yaml");
  assert.equal(f.schema, 1);
  assert.deepEqual(f.hosts["local"], { provider: "ollama", url: "http://ollama.example:11434" });
  assert.deepEqual(f.hosts["cloud"], { provider: "anthropic" });
  assert.deepEqual(f.roles["chat"], { model: "llama3.2:3b", num_ctx: 131072, host: "local" });
  assert.deepEqual(f.roles["review"], { model: "claude-opus-5-5", host: "cloud" });
});

test("text that is not YAML is refused", () => {
  assert.match(reasonOf("roles: [unclosed"), /YAML/);
});

test("a top level that is not a mapping is refused", () => {
  assert.match(reasonOf("- a\n- b\n"), /top level/);
  assert.match(reasonOf(""), /top level/);
});

test("an unknown schema version is refused", () => {
  assert.match(reasonOf(GOOD.replace("schema: 1", "schema: 2")), /schema/);
  assert.match(reasonOf(GOOD.replace("schema: 1\n", "")), /schema/);
});

test("an unknown key is refused at each level", () => {
  assert.match(reasonOf(GOOD + "extra: 1\n"), /unknown key "extra"/);
  assert.match(reasonOf(GOOD.replace("host: cloud }", "host: cloud, temp: 1 }")), /unknown key "temp"/);
  assert.match(reasonOf(GOOD.replace("provider: anthropic }", "provider: anthropic, key: x }")), /unknown key "key"/);
});

test("a role needs a model and a host", () => {
  assert.match(reasonOf(GOOD.replace('model: "claude-opus-5-5", ', "")), /role "review".*model/);
  assert.match(reasonOf(GOOD.replace(", host: cloud", "")), /role "review".*host/);
  assert.match(reasonOf(GOOD.replace('"claude-opus-5-5"', '"  "')), /role "review".*model/);
});

test("a role names a host that the file holds", () => {
  assert.match(reasonOf(GOOD.replace("host: cloud", "host: mars")), /host "mars"/);
});

test("a host name that is a property of every object is not a host", () => {
  for (const name of ["constructor", "valueof", "hasownproperty"]) {
    assert.match(reasonOf(GOOD.replace("host: cloud", `host: ${name}`)), new RegExp(`host "${name}" is not in hosts`), name);
  }
  assert.match(reasonOf(GOOD.replace("host: cloud", "host: toString")), /host "toString" is not in hosts/);
});

test("a host or a role with the name constructor is an ordinary entry", () => {
  const text = GOOD.replace("  cloud: {", "  constructor: {").replace("host: cloud", "host: constructor").replace("  review:", "  constructor:");
  const f = parseModelsFile(text, "X:/models.yaml");
  assert.deepEqual(resolveRole(f, "constructor"), {
    role: "constructor",
    model: "claude-opus-5-5",
    host: { name: "constructor", provider: "anthropic" },
  });
});

test("resolveRole does not find a role that is a property of every object", () => {
  const f = parseModelsFile(GOOD, "X:/models.yaml");
  for (const name of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
    assert.throws(
      () => resolveRole(f, name),
      (err: unknown) =>
        err instanceof ModelsFileError &&
        err.reason.includes(`role "${name}" is not in the file`) &&
        /chat, review, vision/.test(err.reason),
      name,
    );
  }
});

test("a role of an Ollama host needs a context length", () => {
  assert.match(reasonOf(GOOD.replace("num_ctx: 8192, ", "")), /role "vision".*num_ctx/);
});

test("a context length is a whole number from 1 to 2147483647", () => {
  for (const bad of ["0", "-1", "1.5", "2147483648", '"8192"', "true"]) {
    assert.match(reasonOf(GOOD.replace("num_ctx: 8192", `num_ctx: ${bad}`)), /num_ctx/, bad);
  }
});

test("an Ollama host needs an http or https URL", () => {
  assert.match(reasonOf(GOOD.replace(', url: "http://ollama.example:11434"', "")), /host "local".*url/);
  assert.match(reasonOf(GOOD.replace("http://ollama.example:11434", "ftp://ollama.example")), /host "local".*url/);
  assert.match(reasonOf(GOOD.replace("http://ollama.example:11434", "ollama.example:11434")), /host "local".*url/);
});

test("an unknown provider is refused", () => {
  assert.match(reasonOf(GOOD.replace("provider: anthropic", "provider: acme")), /provider/);
});

test("a role name or a host name with a wrong form is refused", () => {
  assert.match(reasonOf(GOOD.replace("  chat:", "  Chat Model:")), /name/);
  assert.match(reasonOf(GOOD.replace("  local:", "  LOCAL 1:").replace(/host: local/g, "host: LOCAL 1")), /name/);
});

test("an anchor, an alias, a tag and a second document are refused", () => {
  assert.match(reasonOf(GOOD.replace("chat:   {", "chat: &c {")), /anchor/);
  assert.match(
    reasonOf(GOOD.replace("chat:   {", "chat: &c {").replace(/vision: \{[^}]*\}/, "vision: *c")),
    /anchor|alias/,
  );
  assert.match(reasonOf(GOOD.replace('"llama3.2:3b"', '!!str "llama3.2:3b"')), /tag/);
  assert.match(reasonOf(GOOD + "---\nschema: 1\n"), /one document/);
});

test("a duplicate key is refused", () => {
  assert.match(reasonOf(GOOD + "schema: 1\n"), /YAML/);
});

test("resolveRole gives the model, the context length and the host of a role", () => {
  const f = parseModelsFile(GOOD, "X:/models.yaml");
  assert.deepEqual(resolveRole(f, "vision"), {
    role: "vision",
    model: "nomic-embed-text",
    num_ctx: 8192,
    host: { name: "local", provider: "ollama", url: "http://ollama.example:11434" },
  });
  assert.deepEqual(resolveRole(f, "review"), {
    role: "review",
    model: "claude-opus-5-5",
    host: { name: "cloud", provider: "anthropic" },
  });
});

test("resolveRole lets the variable of the tool replace the model and the context length", () => {
  const f = parseModelsFile(GOOD, "X:/models.yaml");
  const r = resolveRole(f, "vision", { model: " other:1 ", num_ctx: "4096" });
  assert.equal(r.model, "other:1");
  assert.equal(r.num_ctx, 4096);
  assert.equal(resolveRole(f, "vision", { model: "  ", num_ctx: "" }).model, "nomic-embed-text");
  assert.throws(() => resolveRole(f, "vision", { num_ctx: "many" }), /num_ctx/);
});

test("resolveRole fails on a role that the file does not hold, and names the roles it holds", () => {
  const f = parseModelsFile(GOOD, "X:/models.yaml");
  assert.throws(
    () => resolveRole(f, "sort"),
    (err: unknown) =>
      err instanceof ModelsFileError &&
      err.path === "X:/models.yaml" &&
      /role "sort"/.test(err.reason) &&
      /chat, review, vision/.test(err.reason),
  );
});

test("resolveModelsPath reads the variable and refuses a missing or blank value", () => {
  assert.equal(resolveModelsPath({ [MODELS_FILE_ENV]: " X:/m.yaml " }), "X:/m.yaml");
  assert.throws(() => resolveModelsPath({}), new RegExp(MODELS_FILE_ENV));
  assert.throws(() => resolveModelsPath({ [MODELS_FILE_ENV]: "  " }), new RegExp(MODELS_FILE_ENV));
});

test("shippedModelsPath finds the shipped file from the folder of the module and the two above it", () => {
  const root = mkdtempSync(join(tmpdir(), "models-path-"));
  mkdirSync(join(root, "a", "b"), { recursive: true });
  writeFileSync(join(root, "models.yaml"), GOOD);
  const url = pathToFileURL(join(root, "a", "b", "index.mjs")).href;
  assert.equal(shippedModelsPath(url), join(root, "models.yaml"));
  writeFileSync(join(root, "a", "models.yaml"), GOOD);
  assert.equal(shippedModelsPath(url), join(root, "a", "models.yaml"));
});

test("shippedModelsPath fails when there is no shipped file", () => {
  const root = mkdtempSync(join(tmpdir(), "models-none-"));
  const url = pathToFileURL(join(root, "index.mjs")).href;
  assert.throws(() => shippedModelsPath(url), /no shipped models.yaml/);
});

test("modelFor: the variable of the tool wins and the file is not read", () => {
  const url = pathToFileURL(join(mkdtempSync(join(tmpdir(), "models-env-")), "index.mjs")).href;
  assert.equal(modelFor("review", "M_X", url, { M_X: " mine " }), "mine");
});

test("modelFor: without the variable the file gives the model, read at each call", () => {
  const dir = mkdtempSync(join(tmpdir(), "models-call-"));
  const path = join(dir, "models.yaml");
  const env = { [MODELS_FILE_ENV]: path };
  writeFileSync(path, GOOD);
  assert.equal(modelFor("review", "M_X", import.meta.url, env), "claude-opus-5-5");
  writeFileSync(path, GOOD.replace("claude-opus-5-5", "other-model"));
  assert.equal(modelFor("review", "M_X", import.meta.url, { ...env, M_X: "  " }), "other-model");
});

test("modelFor: a missing file, an invalid file and a missing role are errors that name the path", () => {
  const dir = mkdtempSync(join(tmpdir(), "models-err-"));
  const path = join(dir, "models.yaml");
  const env = { [MODELS_FILE_ENV]: path };
  const names = (err: unknown) => err instanceof ModelsFileError && err.path === path;
  assert.throws(() => modelFor("review", "M_X", import.meta.url, env), names);
  writeFileSync(path, "schema: 9\n");
  assert.throws(() => modelFor("review", "M_X", import.meta.url, env), names);
  writeFileSync(path, GOOD);
  assert.throws(() => modelFor("sort", "M_X", import.meta.url, env), (e: unknown) => names(e) && /role "sort"/.test((e as ModelsFileError).reason));
});

test("readModelsFile reads a file, and a missing file is an error with the path", () => {
  const dir = mkdtempSync(join(tmpdir(), "fleet-models-"));
  const path = join(dir, "models.yaml");
  writeFileSync(path, GOOD);
  assert.equal(readModelsFile(path).roles["chat"]?.model, "llama3.2:3b");
  const missing = join(dir, "none.yaml");
  assert.throws(
    () => readModelsFile(missing),
    (err: unknown) => err instanceof ModelsFileError && err.path === missing && /read/.test(err.reason),
  );
});

test("a blank variable (what ${VAR:-} gives) counts as absent and the shipped file is used", () => {
  const root = mkdtempSync(join(tmpdir(), "models-blank-"));
  writeFileSync(join(root, "models.yaml"), GOOD);
  const url = pathToFileURL(join(root, "index.mjs")).href;
  for (const blank of ["", "   "]) {
    assert.equal(modelFor("review", "M_X", url, { [MODELS_FILE_ENV]: blank }), "claude-opus-5-5");
  }
});
