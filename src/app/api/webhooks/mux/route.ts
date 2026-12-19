import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { syncVideo } from "@/modules/videos/sync";

// Mux tells us when an upload or asset changes, so status doesn't depend on someone
// opening the dashboard. Every call is checked against the signing secret first.

function validSignature(body: string, header: string | null, secret: string) {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => p.split("=") as [string, string]),
  );
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t)) return false;
  // Reject old deliveries so a captured request can't be replayed later.
  if (Math.abs(Date.now() / 1000 - t) > 5 * 60) return false;
  const expected = createHmac("sha256", secret)
    .update(`${parts.t}.${body}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

const handled = new Set([
  "video.upload.asset_created",
  "video.upload.errored",
  "video.upload.cancelled",
  "video.asset.ready",
  "video.asset.errored",
]);

export async function POST(request: Request) {
  const secret = env.MUX_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook not configured", { status: 503 });

  const body = await request.text();
  if (!validSignature(body, request.headers.get("mux-signature"), secret))
    return new Response("Bad signature", { status: 400 });

  let event: {
    id?: string;
    type?: string;
    data?: { passthrough?: string };
  };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!event.id || !event.type)
    return new Response("Bad request", { status: 400 });
  if (!handled.has(event.type)) return new Response("Ignored", { status: 200 });

  if (await db.muxWebhookEvent.findUnique({ where: { id: event.id } }))
    return new Response("Already handled", { status: 200 });

  const videoId = event.data?.passthrough;
  try {
    if (videoId) await syncVideo(videoId);
  } catch (error) {
    console.error("Mux webhook could not update a video:", error);
    // A server error makes Mux try again later.
    return new Response("Failed", { status: 500 });
  }
  await db.muxWebhookEvent.upsert({
    where: { id: event.id },
    create: { id: event.id, type: event.type },
    update: {},
  });
  return new Response("OK", { status: 200 });
}
