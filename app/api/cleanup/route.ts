import { del, list } from "@vercel/blob";

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response(null, { status: 401 });
  }
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "sonora-uploads/", cursor });
    const expired = page.blobs.filter((blob) => Date.now() - blob.uploadedAt.getTime() > 60 * 60 * 1000);
    if (expired.length) await del(expired.map((blob) => blob.url));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return Response.json({ ok: true });
}
