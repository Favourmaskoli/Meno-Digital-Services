import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { listCertificatesFor } from "@/modules/certificates/queries";

export default async function Page() {
  const user = await requireRole("STUDENT");
  const certificates = await listCertificatesFor(user.id);
  return (
    <DashboardShell title="My certificates" name={user.name}>
      <Link href="/student" className="text-sm underline">
        Back to my courses
      </Link>
      {certificates.length === 0 ? (
        <p className="text-slate-600">
          Certificates you earn will appear here.
        </p>
      ) : (
        <ul className="space-y-3">
          {certificates.map((c) => (
            <li
              key={c.id}
              className="panel flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-semibold">{c.courseTitle}</p>
                <p className="text-sm text-slate-600">{c.number}</p>
              </div>
              <Link
                href={`/certificates/${c.number}`}
                className="btn btn-primary"
              >
                View certificate
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
