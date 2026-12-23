export const dynamic = "force-dynamic";

export const GET = () =>
  Response.json({ status: "ok", version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" }, { headers: { "Cache-Control": "no-store" } });
