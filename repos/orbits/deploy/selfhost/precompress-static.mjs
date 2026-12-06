import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { brotliCompressSync, zstdCompressSync, constants } from "node:zlib";

export async function precompressStatic(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await precompressStatic(path);
    else if (entry.isFile() && !/\.(br|zst|gz)$/.test(entry.name)) {
      const bytes = await readFile(path);
      await writeFile(`${path}.br`, brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }), { mode: 0o644 });
      await writeFile(`${path}.zst`, zstdCompressSync(bytes, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }), { mode: 0o644 });
    } else if (!entry.isFile()) throw new Error(`Unsupported static entry: ${path}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await precompressStatic(resolve(process.argv[2] ?? ".next/static"));
}
