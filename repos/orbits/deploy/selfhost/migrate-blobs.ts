/** Prepared migration. --plan is offline; --dry-run inventories metadata without writes. */
import { createHash } from "node:crypto";
import { list, get } from "@vercel/blob";
import { S3Client } from "@aws-sdk/client-s3";
import { createS3Storage, s3Configuration } from "../../shared/runtime-target/s3-storage";

const auditSql = `-- READ ONLY: locate historical absolute Blob references before any rewrite.
SELECT workspace_id, collection_name, record_id
FROM orbit_records
WHERE payload::text LIKE '%blob.vercel-storage.com%';
-- Adapter reads accept historical private/public Blob URLs and map them to the
-- same COS key. Current card/ZIP keys and event-cover API URLs need no rewrite.
-- Direct externally rendered historical URLs require a separately reviewed,
-- field-specific migration; do not run a blanket JSON/text replacement.`;
async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(arg => !["--plan", "--dry-run", "--execute"].includes(arg))) throw new Error("Use --plan, --dry-run or --execute");
  if (!args.length || args[0] === "--plan") {
    console.log("Offline plan: list Blob pages; copy each pathname unchanged to private COS; verify SHA-256; emit URL/key manifest. No connections made.");
    console.log(auditSql);
    return;
  }
  if (process.env.ORBIT_RUNTIME_TARGET !== "selfhost") throw new Error("Selfhost opt-in required");
  const dryRun = args[0] === "--dry-run";
  const config = dryRun ? null : s3Configuration();
  const storage = config ? createS3Storage(new S3Client(config.client), config.bucket) : null;
  const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, limit: 1000 });
    for (const object of page.blobs) {
      if (dryRun) {
        console.log(JSON.stringify({ sourceUrl: object.url, key: object.pathname, size: object.size, action: "would-copy-and-verify", rewriteRequiredForAdapterReads: false }));
        continue;
      }
      const source = await get(object.url, { access: "private", useCache: false });
      if (!source || source.statusCode !== 200) throw new Error("Source object unavailable");
      const bytes = Buffer.from(await new Response(source.stream).arrayBuffer());
      // Re-runs never overwrite a conflicting existing destination.
      const existing = await storage.get(object.pathname);
      if (existing) {
        const previous = Buffer.from(await new Response(existing.stream).arrayBuffer());
        if (sha(previous) !== sha(bytes)) throw new Error("Destination object conflicts with source");
      } else {
        await storage.put(object.pathname, bytes, { allowOverwrite: false, contentType: source.blob.contentType });
      }
      const copied = await storage.get(object.pathname);
      if (!copied || sha(Buffer.from(await new Response(copied.stream).arrayBuffer())) !== sha(bytes)) throw new Error("Copy verification failed");
      console.log(JSON.stringify({ sourceUrl: object.url, key: object.pathname, size: bytes.length, sha256: sha(bytes), rewriteRequiredForAdapterReads: false }));
    }
    if (!page.hasMore) break;
    if (!page.cursor || page.cursor === cursor) throw new Error("Invalid source cursor");
    cursor = page.cursor;
  } while (true);
  console.log(auditSql);
}
main().catch(() => { console.error("Blob migration failed; inspect source/destination without exposing credentials"); process.exitCode = 1; });
