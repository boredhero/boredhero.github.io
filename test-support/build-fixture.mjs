import { execFileSync } from "node:child_process";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

export async function buildFixture(t) {
  // Keep the fixture under the project so it can use its build dependencies.
  const dir = await mkdtemp(join(root, ".build-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const path of ["build.mjs", "build", "index.html", "garden", "assets", "CNAME", "LICENSE.txt", "roman_dinner"]) {
    await cp(join(root, path), join(dir, path), { recursive: true });
  }

  const build = () => execFileSync(process.execPath, ["build.mjs"], { cwd: dir });
  return { root, dir, build };
}
