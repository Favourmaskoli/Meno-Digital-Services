import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/", label: "Services" },
  { href: "/academy", label: "Academy" },
  { href: "/academy#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
        <Link href="/" aria-label="Meno Digital Services home">
          <Image
            src="/logo.png"
            alt="Meno Digital Services"
            width={165}
            height={40}
            priority
          />
        </Link>
        <nav
          aria-label="Main"
          className="order-last flex w-full gap-6 text-sm font-medium md:order-none md:w-auto"
        >
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="py-1 hover:text-brand">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-2">
          <Link href="/sign-in" className="btn btn-outline !px-4 !py-2">
            Log in
          </Link>
          <Link
            href="/academy#courses"
            className="btn btn-sun hidden !py-2 sm:inline-flex"
          >
            Browse courses
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-navy text-sm text-blue-100">
      <div className="wrap flex flex-wrap justify-between gap-4 py-8">
        <p>© {new Date().getFullYear()} Meno Digital Services</p>
        <nav aria-label="Footer" className="flex gap-6">
          <Link href="/academy">Academy</Link>
          <Link href="/sign-in">Log in</Link>
          <Link href="/sign-up">Create account</Link>
        </nav>
      </div>
    </footer>
  );
}
