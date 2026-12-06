import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { RuntimeEnv } from "./index";

export function s3Configuration(env: RuntimeEnv = process.env) {
  const pathStyle = env.COS_FORCE_PATH_STYLE?.trim() || "false";
  if (pathStyle !== "true" && pathStyle !== "false") throw new Error("COS_FORCE_PATH_STYLE must be true or false");
  const required = (name: string) => {
    if (!env[name]?.trim()) throw new Error(`Missing selfhost storage variable: ${name}`);
    return env[name]!.trim();
  };
  return {
    bucket: required("COS_BUCKET"),
    client: {
      endpoint: env.COS_ENDPOINT || "https://cos.ap-tokyo.myqcloud.com",
      region: env.COS_REGION || "ap-tokyo",
      forcePathStyle: pathStyle === "true",
      // COS/S3-compatible services need not support optional AWS checksum trailers.
      requestChecksumCalculation: "WHEN_REQUIRED" as const,
      responseChecksumValidation: "WHEN_REQUIRED" as const,
      credentials: { accessKeyId: required("COS_ACCESS_KEY_ID"), secretAccessKey: required("COS_SECRET_ACCESS_KEY") },
    },
  };
}

/** Keys remain provider independent. External URLs must never become arbitrary S3 keys. */
export function storageKey(reference: string): string {
  let key = reference;
  if (/^https?:\/\//i.test(reference)) {
    const url = new URL(reference);
    if (!url.hostname.endsWith(".private.blob.vercel-storage.com") &&
        !url.hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error("Unsupported storage reference");
    key = decodeURIComponent(url.pathname.slice(1));
  }
  if (!key || key.startsWith("/") || key.includes("\\") || key.includes("\0") ||
      key.split("/").some(part => part === "." || part === "..")) throw new Error("Invalid storage key");
  return key;
}

export function createS3Storage(client: Pick<S3Client, "send">, bucket: string) {
  return {
    async put(reference: string, bytes: Buffer, options: { contentType?: string; allowOverwrite?: boolean } = {}) {
      const key = storageKey(reference);
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes,
        ContentType: options.contentType, ...(options.allowOverwrite === false ? { IfNoneMatch: "*" } : {}) }));
      return { pathname: key, url: key, downloadUrl: key, contentType: options.contentType || "application/octet-stream", contentDisposition: "attachment" };
    },
    async get(reference: string, options: { abortSignal?: AbortSignal } = {}) {
      try {
        const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: storageKey(reference) }), options);
        if (!result.Body) return null;
        return { statusCode: 200 as const, stream: result.Body.transformToWebStream() };
      } catch (error) {
        if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
        throw error;
      }
    },
    async del(references: string | string[]) {
      for (const reference of typeof references === "string" ? [references] : references) {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: storageKey(reference) }));
      }
    },
    async list(options: { prefix?: string; cursor?: string; limit?: number } = {}) {
      const result = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: options.prefix,
        ContinuationToken: options.cursor, MaxKeys: options.limit || 1000 }));
      return { blobs: (result.Contents || []).map(object => ({ pathname: object.Key!, url: object.Key!, size: object.Size || 0 })),
        hasMore: !!result.IsTruncated, cursor: result.NextContinuationToken };
    },
    async signedReadUrl(reference: string, expiresIn = 300) {
      if (!Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 3600) throw new Error("Invalid signed URL lifetime");
      return getSignedUrl(client as S3Client, new GetObjectCommand({ Bucket: bucket, Key: storageKey(reference) }), { expiresIn });
    },
  };
}

let configured: ReturnType<typeof createS3Storage> | undefined;
export function configuredS3Storage() {
  if (!configured) {
    const config = s3Configuration();
    configured = createS3Storage(new S3Client(config.client), config.bucket);
  }
  return configured;
}
