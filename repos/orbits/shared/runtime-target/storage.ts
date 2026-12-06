import type { PutCommandOptions, GetCommandOptions, ListCommandOptions } from "@vercel/blob";
import { isSelfhost } from "./index";
import { configuredS3Storage } from "./s3-storage";

// The default branch forwards original arguments directly to the original SDK.
export async function put(key: string, bytes: Buffer, options: PutCommandOptions) {
  return isSelfhost() ? configuredS3Storage().put(key, bytes, options) : (await import("@vercel/blob")).put(key, bytes, options);
}
export async function get(key: string, options: GetCommandOptions) {
  return isSelfhost() ? configuredS3Storage().get(key, options) : (await import("@vercel/blob")).get(key, options);
}
export async function del(keys: string | string[]) {
  return isSelfhost() ? configuredS3Storage().del(keys) : (await import("@vercel/blob")).del(keys);
}
export async function list(options: ListCommandOptions) {
  return isSelfhost() ? configuredS3Storage().list(options) : (await import("@vercel/blob")).list(options);
}
/** Private application downloads normally stream through authenticated API routes. */
export async function signedReadUrl(key: string, expiresIn = 300) {
  if (!isSelfhost()) throw new Error("Use the existing authenticated download route on Vercel");
  return configuredS3Storage().signedReadUrl(key, expiresIn);
}
