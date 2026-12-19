import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

export function isStorageConfigured() {
  return Boolean(
    env.STORAGE_ENDPOINT &&
    env.STORAGE_REGION &&
    env.STORAGE_BUCKET &&
    env.STORAGE_ACCESS_KEY_ID &&
    env.STORAGE_SECRET_ACCESS_KEY,
  );
}

let client: S3Client | undefined;
function s3() {
  if (!isStorageConfigured()) throw new Error("File storage isn't set up.");
  client ??= new S3Client({
    region: env.STORAGE_REGION,
    endpoint: env.STORAGE_ENDPOINT,
    credentials: {
      accessKeyId: env.STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY!,
    },
    // Neon Object Storage only supports path-style addressing.
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string,
) {
  await s3().send(
    new PutObjectCommand({
      Bucket: env.STORAGE_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
}

export async function getObject(key: string) {
  const res = await s3().send(
    new GetObjectCommand({ Bucket: env.STORAGE_BUCKET, Key: key }),
  );
  if (!res.Body) throw new Error("Empty object.");
  return {
    stream: res.Body.transformToWebStream(),
    contentType: res.ContentType,
    length: res.ContentLength,
  };
}

/** Best effort: a leftover file is harmless, a failed delete must not break the page. */
export async function deleteObjects(keys: (string | null | undefined)[]) {
  if (!isStorageConfigured()) return;
  for (const key of keys) {
    if (!key) continue;
    try {
      await s3().send(
        new DeleteObjectCommand({ Bucket: env.STORAGE_BUCKET, Key: key }),
      );
    } catch (error) {
      console.error("Could not delete a stored file:", error);
    }
  }
}
