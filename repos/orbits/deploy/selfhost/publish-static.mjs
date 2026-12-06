import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function files(directory, prefix = "") {
  const result = [];
  for (const entry of await readdir(join(directory, prefix), { withFileTypes: true })) {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) result.push(...await files(directory, path));
    else if (entry.isFile()) result.push(path);
    else throw new Error(`Unsupported static entry: ${path}`);
  }
  return result;
}

async function assertSameIfPresent(source, target) {
  try {
    if (!(await readFile(source)).equals(await readFile(target))) throw new Error(`Immutable static collision: ${target}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

// The deploy lock serializes writers. Never overwrite or delete a published file,
// including on a failed deployment: pages from the previous release may need it.
export async function publishStatic(source, destination, release) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(release)) throw new Error("Invalid static release ID");
  const paths = await files(source);
  if (!paths.length) throw new Error("Static source is empty");
  const roots = [join(destination, "releases", release, "_next/static"), join(destination, "merged/_next/static")];
  // Check every destination before publishing anything; fail before proxy switch.
  for (const root of roots) {
    for (const path of paths) await assertSameIfPresent(join(source, path), join(root, path));
  }
  for (const root of roots) {
    for (const path of paths) {
      const target = join(root, path);
      await mkdir(join(target, ".."), { recursive: true, mode: 0o755 });
      try {
        await copyFile(join(source, path), target, constants.COPYFILE_EXCL);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        await assertSameIfPresent(join(source, path), target);
      }
    }
  }
  console.log(`Static release ${release}: ${paths.length} files retained in releases/ and merged/`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 5) throw new Error("Usage: publish-static.mjs SOURCE DESTINATION RELEASE");
  await publishStatic(resolve(process.argv[2]), resolve(process.argv[3]), process.argv[4]);
}
