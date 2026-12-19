import "server-only";
import type { VideoProvider } from "@/generated/prisma/client";
import { muxProvider } from "./mux";
import type { VideoProviderAdapter } from "./types";

// Mux is the only provider for launch. To add another, write an adapter
// and list it here; lessons, projects and the player don't change.
const providers: Partial<Record<VideoProvider, VideoProviderAdapter>> = {
  MUX: muxProvider,
};

export const providerOptions = () =>
  Object.values(providers).map((p) => ({
    id: p.id,
    label: p.label,
    unavailableReason: p.unavailableReason(),
  }));

export function getProvider(id: VideoProvider): VideoProviderAdapter {
  const provider = providers[id];
  if (!provider) throw new Error(`No video provider is set up for ${id}.`);
  return provider;
}
