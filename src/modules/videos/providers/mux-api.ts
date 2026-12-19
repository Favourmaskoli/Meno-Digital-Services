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

/** A Mux failure with a message a person can act on. The raw reply is only logged. */
export class MuxError extends Error {
  constructor(
    public status: number,
    public friendly: string,
  ) {
    super(friendly);
  }
}

function friendlyMessage(status: number) {
  if (status === 401 || status === 403)
    return "Mux rejected our keys. Check the Mux settings in .env.";
  if (status === 402)
    return "Mux says the account needs attention (billing or plan limit). Check your Mux billing.";
  if (status === 429)
    return "Mux is rate limiting us. Wait a minute and try again.";
  if (status >= 500) return "Mux is having problems. Try again shortly.";
  return "Mux couldn't complete that request.";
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
  if (!res.ok) {
    console.error(`Mux ${res.status}:`, await res.text());
    throw new MuxError(res.status, friendlyMessage(res.status));
  }
  if (res.status === 204) return null;
  return (await res.json()).data;
}

export async function createUpload(
  videoId: string,
  options: { capResolution?: boolean } = {},
): Promise<{ id: string; url: string }> {
  return call("/uploads", {
    method: "POST",
    body: JSON.stringify({
      cors_origin: new URL(env.BETTER_AUTH_URL).origin,
      new_asset_settings: {
        playback_policies: ["signed"],
        video_quality: "basic",
        passthrough: videoId,
        // Student videos are capped so one long, huge recording can't run up the bill.
        ...(options.capResolution && { max_resolution_tier: "1080p" }),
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
    duration?: number;
    playback_ids?: { id: string; policy: string }[];
  }>;
}

/** Best effort: removes one video from Mux so you don't keep paying to store it. */
export async function discardMuxVideo(ids: {
  uploadId?: string;
  assetId?: string;
}) {
  try {
    let assetId = ids.assetId;
    if (!assetId && ids.uploadId) {
      const upload = await getUpload(ids.uploadId);
      if (upload.status === "waiting") {
        await call(`/uploads/${encodeURIComponent(ids.uploadId)}/cancel`, {
          method: "PUT",
        });
      }
      assetId = upload.asset_id;
    }
    if (assetId)
      await call(`/assets/${encodeURIComponent(assetId)}`, {
        method: "DELETE",
      });
  } catch (error) {
    console.error("Could not remove a video from Mux:", error);
  }
}

/**
 * Like discardMuxVideo, but tells the caller if it failed. Used where we must be sure the
 * file is gone before forgetting about it (retention). A file Mux no longer has counts as gone.
 */
export async function removeMuxVideoStrict(ids: {
  uploadId?: string;
  assetId?: string;
}) {
  try {
    let assetId = ids.assetId;
    if (!assetId && ids.uploadId) {
      const upload = await getUpload(ids.uploadId);
      if (upload.status === "waiting")
        await call(`/uploads/${encodeURIComponent(ids.uploadId)}/cancel`, {
          method: "PUT",
        });
      assetId = upload.asset_id;
    }
    if (assetId)
      await call(`/assets/${encodeURIComponent(assetId)}`, {
        method: "DELETE",
      });
  } catch (error) {
    if (error instanceof MuxError && error.status === 404) return;
    throw error;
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
