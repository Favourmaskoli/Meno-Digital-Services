"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/modules/auth/client";

export type NavItem = { href: string; label: string; match?: string[] };

export function AppShell({
  title,
  name,
  roleLabel,
  items,
  children,
}: {
  title: string;
  name: string;
  roleLabel: string;
  items: NavItem[];
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // The menu is open only for the page it was opened on, so it closes by itself on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) return;
    router.replace("/sign-in");
    router.refresh();
  }

  const active = (item: NavItem) => {
    const path = item.href.split("#")[0];
    if (item.href.includes("#")) return false;
    return (
      pathname === path ||
      (item.match ?? []).some((m) => pathname.startsWith(m))
    );
  };
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen lg:flex">
      {/* Top bar, small screens only */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-2.5 lg:hidden">
        <Link href="/" aria-label="Meno Digital Services home">
          <Image src="/logo.png" alt="" width={120} height={29} priority />
        </Link>
        <button
          type="button"
          className="btn btn-outline btn-small"
          aria-expanded={open}
          aria-controls="app-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-navy/50 lg:hidden"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      {/* One sidebar: a fixed column on large screens, a slide-in drawer on small ones */}
      <aside
        id="app-nav"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="hidden px-5 pt-5 pb-4 lg:block">
          <Link href="/" aria-label="Meno Digital Services home">
            <Image src="/logo.png" alt="" width={140} height={34} />
          </Link>
        </div>
        <nav
          aria-label="Dashboard"
          className="flex-1 space-y-1 overflow-y-auto px-3 pt-16 lg:pt-2"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active(item) ? "page" : undefined}
              className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active(item) ? "bg-navy text-white" : "text-ink hover:bg-mist"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/academy"
            className="block rounded-lg px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-mist"
          >
            View website
          </Link>
        </nav>
        <div className="border-t border-line p-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-bold text-navy"
            >
              {initials || "?"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="muted text-xs">{roleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="btn btn-outline btn-small mt-3 w-full"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-5xl px-5 py-6 sm:px-8 lg:py-10">
          <h1 className="text-2xl font-bold tracking-tight text-navy">
            {title}
          </h1>
          <div className="mt-6 space-y-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
