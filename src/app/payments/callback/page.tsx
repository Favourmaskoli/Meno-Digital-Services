import Link from "next/link";
import { settlePayment } from "@/modules/payments/fulfil";

const messages = {
  SUCCESS: [
    "Payment received",
    "You're enrolled. Your course is waiting in your dashboard.",
  ],
  PENDING: [
    "Payment not confirmed yet",
    "Paystack hasn't confirmed this payment. If you completed it, refresh this page in a minute.",
  ],
  FAILED: [
    "Payment didn't go through",
    "The payment was not completed. You can try again from the course page.",
  ],
  REVIEW: [
    "We're checking your payment",
    "Something about this payment needs a manual check. Please contact us and quote the reference below.",
  ],
  UNKNOWN: [
    "We couldn't find that payment",
    "Check the link, or look in your dashboard for your courses.",
  ],
  ERROR: [
    "We couldn't check your payment just now",
    "Your money is safe if you were charged. Refresh this page in a minute.",
  ],
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string | string[] }>;
}) {
  const { reference } = await searchParams;
  let result: keyof typeof messages = "UNKNOWN";
  if (typeof reference === "string") {
    try {
      result = (await settlePayment(reference)) ?? "UNKNOWN";
    } catch (error) {
      console.error("Callback could not settle payment:", error);
      result = "ERROR";
    }
  }
  const [title, body] = messages[result];

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 px-6">
      <h1 className="text-3xl font-bold text-navy">{title}</h1>
      <p>{body}</p>
      {typeof reference === "string" && result !== "UNKNOWN" && (
        <p className="text-sm break-all text-slate-600">
          Reference: {reference}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className="btn btn-primary">
          Go to my dashboard
        </Link>
        <Link href="/academy#courses" className="btn btn-outline">
          Browse courses
        </Link>
      </div>
    </main>
  );
}
