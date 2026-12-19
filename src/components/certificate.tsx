/* Sizes use cqw (1% of the certificate's width) so the design scales from a phone to a printed A4 page. */
type Props = {
  studentName: string | null;
  courseTitle: string | null;
  number: string | null;
  completedAt: Date | null;
  issuedAt: Date | null;
  verifyUrl: string | null;
  settings: {
    signatoryName: string;
    signatoryTitle: string;
    signatureUrl: string;
    logoUrl: string;
  };
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** A value, or a clearly marked placeholder when it hasn't been set yet. */
function Slot({
  value,
  placeholder,
}: {
  value: string | null;
  placeholder: string;
}) {
  return value ? (
    <>{value}</>
  ) : (
    <span className="text-slate-400 italic">[{placeholder}]</span>
  );
}

export function Certificate(p: Props) {
  const { settings: s } = p;
  return (
    <div
      className="certificate bg-white text-ink shadow-lg print:shadow-none"
      style={{ containerType: "inline-size" }}
    >
      <div className="relative aspect-[297/210] w-full bg-white p-[2cqw]">
        <div className="absolute inset-[1.2cqw] border-[0.7cqw] border-navy" />
        <div className="absolute inset-[2.6cqw] border-[0.2cqw] border-sun" />
        <div className="relative flex h-full flex-col items-center px-[7cqw] py-[4.5cqw] text-center">
          <div className="flex items-center gap-[1.6cqw]">
            {s.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.logoUrl}
                alt="Meno Digital Academy logo"
                className="h-[7cqw] w-auto max-w-[14cqw] object-contain"
              />
            ) : (
              <div className="flex h-[7cqw] w-[7cqw] items-center justify-center rounded-[0.8cqw] border-[0.2cqw] border-dashed border-slate-400 text-[1cqw] leading-tight text-slate-400">
                Academy logo
              </div>
            )}
            <div className="text-left">
              <p className="text-[2.6cqw] leading-none font-extrabold text-navy">
                Meno Digital Academy
              </p>
              <p className="mt-[0.5cqw] text-[1.3cqw] text-slate-600">
                A division of Meno Digital Services
              </p>
            </div>
          </div>

          <h2 className="mt-[3cqw] text-[4.6cqw] leading-none font-extrabold tracking-tight text-navy">
            Certificate of Completion
          </h2>
          <p className="mt-[2.2cqw] text-[1.6cqw] text-slate-600">
            This certifies that
          </p>
          <p className="mt-[0.8cqw] border-b-[0.2cqw] border-sun px-[3cqw] pb-[0.6cqw] text-[4cqw] leading-tight font-bold break-words">
            <Slot value={p.studentName} placeholder="Student full name" />
          </p>
          <p className="mt-[1.6cqw] text-[1.6cqw] text-slate-600">
            has successfully completed all requirements of
          </p>
          <p className="mt-[0.6cqw] text-[2.8cqw] leading-tight font-bold text-brand break-words">
            <Slot value={p.courseTitle} placeholder="Course title" />
          </p>
          <p className="mt-[1.4cqw] text-[1.5cqw] text-slate-600">
            Completed on{" "}
            <span className="font-semibold text-ink">
              <Slot
                value={p.completedAt ? dateFormat.format(p.completedAt) : null}
                placeholder="Completion date"
              />
            </span>
          </p>

          <div className="mt-auto grid w-full grid-cols-3 items-end gap-[2cqw] text-[1.2cqw]">
            <div className="text-left">
              <div className="flex h-[5cqw] items-end">
                {s.signatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={s.signatureUrl}
                    alt="Signature"
                    className="max-h-[5cqw] w-auto max-w-[16cqw] object-contain"
                  />
                ) : (
                  <span className="text-slate-400 italic">
                    [Signature image]
                  </span>
                )}
              </div>
              <div className="mt-[0.5cqw] border-t-[0.15cqw] border-slate-500 pt-[0.5cqw]">
                <p className="font-semibold text-ink">
                  <Slot
                    value={s.signatoryName || null}
                    placeholder="Authorized signatory name"
                  />
                </p>
                <p className="text-slate-600">
                  <Slot
                    value={s.signatoryTitle || null}
                    placeholder="Signatory job title"
                  />
                </p>
              </div>
            </div>
            <div className="text-center text-slate-600">
              <p>
                Certificate no.{" "}
                <span className="font-semibold text-ink">
                  <Slot value={p.number} placeholder="Certificate number" />
                </span>
              </p>
              <p className="mt-[0.4cqw]">
                Issued{" "}
                <span className="font-semibold text-ink">
                  <Slot
                    value={p.issuedAt ? dateFormat.format(p.issuedAt) : null}
                    placeholder="Issue date"
                  />
                </span>
              </p>
            </div>
            <div className="text-right text-slate-600">
              <p>Verify this certificate at</p>
              <p className="mt-[0.4cqw] font-semibold break-all text-ink">
                <Slot value={p.verifyUrl} placeholder="Verification URL" />
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
