import Link from "next/link";
import { Certificate } from "@/components/certificate";
import { requireRole } from "@/modules/auth/guards";
import { getCertificateSettings } from "@/modules/certificates/queries";

export default async function Page() {
  await requireRole("ADMIN");
  const settings = await getCertificateSettings();
  return (
    <main className="min-h-screen bg-mist px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <Link href="/admin/certificates" className="text-sm underline">
          Back to certificate settings
        </Link>
        <Certificate
          studentName={null}
          courseTitle={null}
          number={null}
          completedAt={null}
          issuedAt={null}
          verifyUrl={null}
          settings={settings}
        />
      </div>
    </main>
  );
}
