// Tell whether a module is the program that node started.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Compare real paths. Node resolves a symbolic link in import.meta.url and keeps
 * it in argv[1], so a comparison of the texts would skip the check and exit 0.
 */
export function isMain(url, started = process.argv[1]) {
  return started !== undefined && realpathSync(started) === realpathSync(fileURLToPath(url));
}
