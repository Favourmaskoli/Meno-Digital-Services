import "server-only";
import { createPrivateKey, sign } from "node:crypto";
import { env } from "@/lib/env";

export function isMuxConfigured() {
  return Boolean(
    env.MUX_TOKEN_ID &&
    env.MUX_TOKEN_SECRET &&
    env.MUX_SIGNING_KEY_ID &&
    env.MUX_SIGNING_PRIVATE_KEY,
  );
}

async function call(path: string, init?: RequestInit) {
  if (!env.MUX_TOKEN_ID || !env.MUX_TOKEN_SECRET)
    throw new Error("Mux keys are not set");
  const auth = Buffer.from(
    `${env.MUX_TOKEN_ID}:${env.MUX_TOKEN_SECRET}`,
  ).toString("base64");
  const res = await fetch(`https://api.mux.com/video/v1${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) throw new Error(`Mux: ${res.status} ${await res.text()}`);
  if (res.status === 204) return null;
  return (await res.json()).data;
}

export async function createUpload(
  lessonId: string,
): Promise<{ id: string; url: string }> {
  return call("/uploads", {
    method: "POST",
    body: JSON.stringify({
      cors_origin: new URL(env.BETTER_AUTH_URL).origin,
      new_asset_settings: {
        playback_policies: ["signed"],
        video_quality: "basic",
        passthrough: lessonId,
      },
    }),
  });
}

export function getUpload(id: string) {
  return call(`/uploads/${encodeURIComponent(id)}`) as Promise<{
    status: string;
    asset_id?: string;
  }>;
}

export function getAsset(id: string) {
  return call(`/assets/${encodeURIComponent(id)}`) as Promise<{
    status: string;
    playback_ids?: { id: string; policy: string }[];
  }>;
}

/** Best effort: removes videos from Mux so you don't keep paying to store them. */
export async function discardLessonVideos(
  lessons: { muxUploadId: string | null; muxAssetId: string | null }[],
) {
  for (const lesson of lessons) {
    try {
      let assetId = lesson.muxAssetId;
      if (!assetId && lesson.muxUploadId) {
        const upload = await getUpload(lesson.muxUploadId);
        if (upload.status === "waiting") {
          await call(
            `/uploads/${encodeURIComponent(lesson.muxUploadId)}/cancel`,
            { method: "PUT" },
          );
        }
        assetId = upload.asset_id ?? null;
      }
      if (assetId)
        await call(`/assets/${encodeURIComponent(assetId)}`, {
          method: "DELETE",
        });
    } catch (error) {
      console.error("Could not remove a video from Mux:", error);
    }
  }
}

export type PlaybackTokens = {
  playback: string;
  thumbnail: string;
  storyboard: string;
};

/** Short-lived tokens for one private video. Only call this after checking the viewer may watch it. */
export function signPlayback(
  playbackId: string,
  notAfter?: Date | null,
): PlaybackTokens {
  const kid = env.MUX_SIGNING_KEY_ID!;
  const key = createPrivateKey(
    Buffer.from(env.MUX_SIGNING_PRIVATE_KEY!, "base64").toString(),
  );
  const now = Math.floor(Date.now() / 1000);
  let exp = now + 6 * 60 * 60;
  if (notAfter) exp = Math.min(exp, Math.floor(notAfter.getTime() / 1000));

  const b64 = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = (aud: string) => {
    const body = `${b64({ alg: "RS256", typ: "JWT", kid })}.${b64({ sub: playbackId, aud, exp, kid })}`;
    return `${body}.${sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
  };
  return {
    playback: token("v"),
    thumbnail: token("t"),
    storyboard: token("s"),
  };
}
