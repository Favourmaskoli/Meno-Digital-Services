import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export type CertificateSettings = {
  signatoryName: string;
  signatoryTitle: string;
  signatureUrl: string;
  logoUrl: string;
};

export async function getCertificateSettings(): Promise<CertificateSettings> {
  const row = await db.certificateSetting.findUnique({ where: { id: "main" } });
  return {
    signatoryName: row?.signatoryName ?? "",
    signatoryTitle: row?.signatoryTitle ?? "",
    signatureUrl: row?.signatureUrl ?? "",
    logoUrl: row?.logoUrl ?? "",
  };
}

export function findCertificateByNumber(number: string) {
  return db.certificate.findUnique({ where: { number } });
}

export function findCertificate(userId: string, courseId: string) {
  return db.certificate.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
}

export function listCertificatesFor(userId: string) {
  return db.certificate.findMany({
    where: { userId },
    orderBy: { issuedAt: "desc" },
  });
}

export function verificationUrl(number: string) {
  return `${env.BETTER_AUTH_URL.replace(/\/$/, "")}/certificates/${number}`;
}
