import { headers } from "next/headers";
import { auth } from "@/modules/auth/server";
import { mediaAccess } from "@/modules/media/access";
import { getObject, isStorageConfigured } from "@/modules/storage/client";

const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

const notFound = () => new Response("Not found", { status: 404 });

// Files are looked up by their stored key, and only returned if this person may see them.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const key = (await params).key.join("/");
  if (!/^(covers|lessons|thumbs)\/[\w-]+\.(jpg|png|gif|webp)$/.test(key))
    return notFound();
  if (!isStorageConfigured()) return notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  const access = await mediaAccess(key, session?.user ?? null);
  if (!access) return notFound();

  try {
    const file = await getObject(key);
    return new Response(file.stream, {
      headers: {
        "Content-Type": imageTypes.has(file.contentType ?? "")
          ? file.contentType!
          : "application/octet-stream",
        ...(file.length !== undefined && {
          "Content-Length": String(file.length),
        }),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        // File names never change, so browsers (and later a CDN) can keep public ones.
        "Cache-Control":
          access === "public"
            ? "public, max-age=31536000, immutable"
            : "private, max-age=3600",
      },
    });
  } catch {
    return notFound();
  }
}
