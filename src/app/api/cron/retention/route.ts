import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runRetention } from "@/modules/retention/run";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Called once a day by Vercel Cron, which sends "Authorization: Bearer <CRON_SECRET>". */
export async function GET(request: Request) {
  if (!env.CRON_SECRET)
    return NextResponse.json(
      { error: "CRON_SECRET is not set" },
      { status: 503 },
    );
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  if (given.length !== want.length || !timingSafeEqual(given, want))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runRetention());
  } catch (e) {
    console.error("retention run failed", e);
    return NextResponse.json({ error: "Run failed" }, { status: 500 });
  }
}
