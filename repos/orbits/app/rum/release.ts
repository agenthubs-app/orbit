export function rumRelease(sha: string | undefined): string {
  return sha && /^[a-f0-9]{7,40}$/i.test(sha) ? sha.slice(0, 12).toLowerCase() : "dev";
}
