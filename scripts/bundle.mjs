// Usage: bun scripts/bundle.mjs [outputRoot]
// outputRoot defaults to the repository root, so the committed bundles are rewritten in place.
import { REPO_ROOT, buildBundles } from "./bundle-lib.mjs";

await buildBundles(process.argv[2] ?? REPO_ROOT);
