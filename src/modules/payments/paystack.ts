import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

const API = "https://api.paystack.co";

async function call(path: string, init?: RequestInit) {
  if (!env.PAYSTACK_SECRET_KEY)
    throw new Error("PAYSTACK_SECRET_KEY is not set");
  const res = await fetch(API + path, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
  });
  const body = await res.json();
  if (!res.ok || !body.status)
    throw new Error(`Paystack: ${body.message ?? res.status}`);
  return body.data;
}

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
}): Promise<string> {
  const data = await call("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
    }),
  });
  return data.authorization_url;
}

export async function verifyTransaction(reference: string) {
  const data = await call(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  return data as {
    status: string;
    reference: string;
    amount: number;
    currency: string;
  };
}

function matches(expectedHex: string, given: string) {
  const a = Buffer.from(expectedHex);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

const hmac = (key: string, data: string) =>
  createHmac("sha512", key).update(data).digest("hex");

/** Accepts Paystack's current `Paystack-Signature` header and the older `x-paystack-signature`. */
export function isValidWebhook(
  headers: Headers,
  rawBody: string,
  nowSeconds = Date.now() / 1000,
) {
  const current = headers.get("paystack-signature");
  if (current && env.PAYSTACK_WEBHOOK_SECRET) {
    const parts = current.split(",").map((p) => p.trim());
    const t = parts.find((p) => p.startsWith("t="))?.slice(2);
    if (t && /^\d+$/.test(t) && Math.abs(nowSeconds - Number(t)) <= 300) {
      const expected = hmac(env.PAYSTACK_WEBHOOK_SECRET, `${t}.${rawBody}`);
      for (const p of parts) {
        if (
          p.startsWith("v1=") &&
          matches(expected, p.slice(p.lastIndexOf(":") + 1))
        )
          return true;
      }
    }
  }
  const legacy = headers.get("x-paystack-signature");
  if (legacy && env.PAYSTACK_SECRET_KEY)
    return matches(hmac(env.PAYSTACK_SECRET_KEY, rawBody), legacy);
  return false;
}
