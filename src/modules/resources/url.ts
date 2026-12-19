const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

/**
 * Only plain web links are allowed. javascript:, data:, file: and similar are refused,
 * as are links with a password in them or without a real host name.
 */
export function checkExternalUrl(raw: string, type?: string): UrlCheck {
  const value = raw.trim();
  if (!value) return { ok: false, error: "Add the link." };
  if (value.length > 2000)
    return { ok: false, error: "That link is too long." };
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "Enter a full link, starting with https://" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { ok: false, error: "Only http and https links are allowed." };
  if (url.username || url.password)
    return { ok: false, error: "Links can't contain a username or password." };
  if (!url.hostname.includes(".") && url.hostname !== "localhost")
    return { ok: false, error: "Enter a link with a real website address." };
  if (type === "YOUTUBE" && !youtubeHosts.has(url.hostname.toLowerCase()))
    return {
      ok: false,
      error: "A YouTube resource needs a youtube.com or youtu.be link.",
    };
  return { ok: true, url: url.toString() };
}

export const resourceTypeLabels = {
  YOUTUBE: "YouTube video",
  VIDEO_LINK: "Video link",
  ARTICLE: "Article or tutorial",
  DOCUMENTATION: "Documentation",
  PLATFORM: "Learning platform",
  OTHER: "Other link",
} as const;
