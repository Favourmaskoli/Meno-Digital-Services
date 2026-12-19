import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Certificate } from "@/components/certificate";
import { PrintButton } from "@/components/print-button";
import {
  findCertificateByNumber,
  getCertificateSettings,
  verificationUrl,
} from "@/modules/certificates/queries";

export const metadata: Metadata = {
  title: "Certificate verification",
  robots: { index: false },
};

// Public on purpose: anyone with the certificate number can check it is genuine.
// It shows only the name, course and dates, never an email address.
export default async function Page({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const cert = await findCertificateByNumber(number.toUpperCase());
  if (!cert) notFound();
  const settings = await getCertificateSettings();

  return (
    <main className="min-h-screen bg-mist px-4 py-8 print:bg-white print:p-0">
      <style>{`@page { size: A4 landscape; margin: 0 }`}</style>
      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="rounded-full bg-green-100 px-4 py-1.5 text-sm font-semibold text-green-900">
            Verified: Meno Digital Academy issued this certificate
          </p>
          <div className="flex gap-2">
            <Link href="/academy" className="btn btn-outline">
              Meno Digital Academy
            </Link>
            <PrintButton />
          </div>
        </div>
        <Certificate
          studentName={cert.studentName}
          courseTitle={cert.courseTitle}
          number={cert.number}
          completedAt={cert.completedAt}
          issuedAt={cert.issuedAt}
          verifyUrl={verificationUrl(cert.number)}
          settings={settings}
        />
      </div>
    </main>
  );
}
