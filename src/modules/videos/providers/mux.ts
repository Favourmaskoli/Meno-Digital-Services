import "server-only";
import {
  createUpload,
  discardMuxVideo,
  getAsset,
  getUpload,
  isMuxConfigured,
  removeMuxVideoStrict,
  signPlayback,
} from "./mux-api";
import type { VideoProviderAdapter } from "./types";

type MuxData = { uploadId?: string; assetId?: string; playbackId?: string };
const read = (value: unknown): MuxData =>
  value && typeof value === "object" ? (value as MuxData) : {};

export const muxProvider: VideoProviderAdapter = {
  id: "MUX",
  label: "Mux",
  unavailableReason: () =>
    isMuxConfigured() ? null : "Add your Mux keys to .env first",

  async createUpload(video) {
    const upload = await createUpload(video.id, {
      capResolution: Boolean(video.ownerId),
    });
    return { uploadUrl: upload.url, data: { uploadId: upload.id } };
  },

  async refresh(video) {
    const data = read(video.providerData);
    if (!data.uploadId && !data.assetId) return null;
    let assetId = data.assetId;
    if (!assetId) {
      const upload = await getUpload(data.uploadId!);
      if (upload.asset_id) assetId = upload.asset_id;
      else if (["errored", "cancelled", "timed_out"].includes(upload.status))
        return { status: "ERRORED" };
      else return null;
    }
    const asset = await getAsset(assetId);
    const playback = asset.playback_ids?.find((p) => p.policy === "signed");
    if (asset.status === "ready" && playback)
      return {
        status: "READY",
        durationSeconds:
          asset.duration !== undefined ? Math.round(asset.duration) : undefined,
        data: { ...data, assetId, playbackId: playback.id },
      };
    return {
      status: asset.status === "errored" ? "ERRORED" : "PROCESSING",
      data: { ...data, assetId },
    };
  },

  async remove(video) {
    await discardMuxVideo(read(video.providerData));
  },

  async removeOrThrow(video) {
    await removeMuxVideoStrict(read(video.providerData));
  },

  playback(video, { notAfter }) {
    const { playbackId } = read(video.providerData);
    if (video.status !== "READY" || !playbackId || !isMuxConfigured())
      return null;
    return {
      type: "mux",
      playbackId,
      tokens: signPlayback(playbackId, notAfter),
    };
  },
};
