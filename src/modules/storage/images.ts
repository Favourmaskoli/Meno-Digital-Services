import "server-only";
import { randomUUID } from "node:crypto";
import { isStorageConfigured, putObject } from "./client";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const kinds = [
  {
    type: "image/jpeg",
    ext: "jpg",
    test: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    type: "image/png",
    ext: "png",
    test: (b: Uint8Array) =>
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
        (x, i) => b[i] === x,
      ),
  },
  {
    type: "image/gif",
    ext: "gif",
    test: (b: Uint8Array) => String.fromCharCode(...b.slice(0, 4)) === "GIF8",
  },
  {
    type: "image/webp",
    ext: "webp",
    test: (b: Uint8Array) =>
      String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  },
];

export type ImageUpload =
  | { ok: true; bytes: Uint8Array; contentType: string; ext: string }
  | { ok: false; error: string };

/**
 * Checks an uploaded file. The type is decided from the file's own first bytes, never from its
 * name or the type the browser claims. SVG is deliberately not allowed: it can contain scripts.
 */
export async function readImage(
  value: FormDataEntryValue | null,
  maxBytes = MAX_IMAGE_BYTES,
): Promise<ImageUpload | null> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (!isStorageConfigured())
    return {
      ok: false,
      error:
        "Image uploads aren't switched on yet. Add your storage keys to .env.",
    };
  if (value.size > maxBytes)
    return {
      ok: false,
      error: `That image is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const kind = kinds.find((k) => k.test(bytes));
  if (!kind)
    return { ok: false, error: "Upload a JPG, PNG, WebP or GIF image." };
  return { ok: true, bytes, contentType: kind.type, ext: kind.ext };
}

/** Saves a checked image under a new random name and returns its key. */
export async function saveImage(
  folder: "covers" | "lessons" | "thumbs",
  image: Extract<ImageUpload, { ok: true }>,
) {
  const key = `${folder}/${randomUUID()}.${image.ext}`;
  await putObject(key, image.bytes, image.contentType);
  return key;
}

export const mediaUrl = (key: string) => `/media/${key}`;
