import { settlePayment } from "@/modules/payments/fulfil";
import { isValidWebhook } from "@/modules/payments/paystack";

export async function POST(request: Request) {
  const raw = await request.text();
  if (!isValidWebhook(request.headers, raw))
    return new Response("Invalid signature", { status: 401 });

  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid body", { status: 400 });
  }

  const reference = event.data?.reference;
  if (event.event === "charge.success" && typeof reference === "string") {
    try {
      await settlePayment(reference);
    } catch (error) {
      console.error("Webhook could not settle payment:", error);
      return new Response("Try again", { status: 500 }); // Paystack will retry
    }
  }
  return new Response("OK");
}
