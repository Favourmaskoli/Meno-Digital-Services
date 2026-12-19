import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { requireRole } from "@/modules/auth/guards";
import { updateCertificateSettings } from "@/modules/certificates/actions";
import { getCertificateSettings } from "@/modules/certificates/queries";

export default async function Page() {
  const user = await requireRole("ADMIN");
  const s = await getCertificateSettings();
  return (
    <DashboardShell title="Certificate settings" name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>
      <p className="text-slate-600">
        These appear on every certificate. Anything you leave blank shows as a
        marked placeholder.
      </p>
      <ActionForm
        action={updateCertificateSettings}
        submit="Save settings"
        className="panel space-y-3"
      >
        <label className="field">
          <span>Authorized signatory&apos;s name</span>
          <input name="signatoryName" defaultValue={s.signatoryName} />
        </label>
        <label className="field">
          <span>Signatory&apos;s job title</span>
          <input name="signatoryTitle" defaultValue={s.signatoryTitle} />
        </label>
        <label className="field">
          <span>Signature image link (https://… or /signature.png)</span>
          <input name="signatureUrl" defaultValue={s.signatureUrl} />
        </label>
        <label className="field">
          <span>Academy logo link (https://… or /logo.png)</span>
          <input name="logoUrl" defaultValue={s.logoUrl} />
        </label>
      </ActionForm>
      <Link href="/admin/certificates/preview" className="btn btn-outline">
        Preview the certificate
      </Link>
    </DashboardShell>
  );
}
