/** Served from Vercel's CDN: one refresh per window however many people visit, and the last good copy while refreshing. */
export const cached = (data: unknown, seconds: number) =>
  Response.json(data, { headers: { "Cache-Control": `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=86400` } });

export const failed = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
