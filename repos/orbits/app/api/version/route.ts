/** Deployment identity only; the existing API authentication boundary still applies. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ deploymentId: process.env.VERCEL_DEPLOYMENT_ID || "dev" }, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
