// The transform of a caller: esbuild, which maps the jsx-runtime import that it
// adds to the first JSX element (NDO-JSXCOV-001).
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath } from "node:url";
import { isMainThread } from "node:worker_threads";
import { transform } from "esbuild";

export async function load(url, context, nextLoad) {
  if (!url.endsWith(".jsx")) return nextLoad(url, context);
  const path = fileURLToPath(url);
  const options = { loader: "jsx", jsx: "automatic", sourcemap: "inline", sourcefile: path, format: "esm" };
  const { code } = await transform(readFileSync(path, "utf8"), options);
  return { format: "module", source: code, shortCircuit: true };
}

if (isMainThread) register(import.meta.url);
