"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Kanban" },
  { href: "/lista", label: "Lista" },
  { href: "/kalender", label: "Kalender" },
  { href: "/kontakter", label: "Adressbok" },
  { href: "/material", label: "Mitt material" },
  { href: "/statistik", label: "Statistik" },
  { href: "/arkiv", label: "Arkiv" },
  { href: "/installningar", label: "Inställningar" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="no-print sticky top-0 flex h-screen w-44 shrink-0 flex-col gap-0.5 border-r border-zinc-200 bg-white p-3">
      <Link href="/" className="mb-4 px-2 text-lg font-semibold tracking-tight">
        jobhunt
      </Link>
      <Link href="/jobb/ny" className="btn-primary mb-3 justify-center">
        + Nytt jobb
      </Link>
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-md px-2 py-1.5 text-sm ${active ? "bg-zinc-100 font-medium" : "text-zinc-600 hover:bg-zinc-50"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
