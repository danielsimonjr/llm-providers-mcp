// Fails when a committed plugin bundle is not the byte-exact output of a fresh build.
// Builds into a temporary folder (the committed files are never written), compares each
// target with the working-tree file, prints the first differing byte, and removes the
// temporary folder in both outcomes.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO_ROOT, TARGETS, buildBundles } from "./bundle-lib.mjs";

function firstDifference(a, b) {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a[index] === b[index]) index++;
  return index;
}

function lineAt(bytes, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < bytes.length; i++) if (bytes[i] === 0x0a) line++;
  const start = bytes.lastIndexOf(0x0a, offset - 1) + 1;
  let end = bytes.indexOf(0x0a, offset);
  if (end === -1) end = bytes.length;
  return { line, text: bytes.subarray(start, end).toString("utf8").slice(0, 200) };
}

const tempRoot = mkdtempSync(join(tmpdir(), "bundle-check-"));
let failures = 0;
try {
  await buildBundles(tempRoot);
  for (const { out, models } of TARGETS) {
    if (!readFileSync(join(tempRoot, models)).equals(readFileSync(join(REPO_ROOT, models)))) {
      failures++;
      console.error(`MISMATCH ${models}: not a byte copy of models.yaml`);
    }
    const fresh = readFileSync(join(tempRoot, out));
    const committed = readFileSync(join(REPO_ROOT, out));
    if (fresh.equals(committed)) {
      console.log(`OK ${out} (${committed.length} bytes)`);
      continue;
    }
    failures++;
    const offset = firstDifference(committed, fresh);
    const where = lineAt(committed, offset);
    console.error(
      `MISMATCH ${out}: first difference at byte ${offset} (line ${where.line}); ` +
        `committed ${committed.length} bytes, fresh build ${fresh.length} bytes`,
    );
    console.error(`  committed line ${where.line}: ${where.text}`);
  }
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}

if (failures > 0) {
  console.error("Committed bundle is not a fresh build. Run `bun run bundle` and commit the result.");
  process.exit(1);
}
