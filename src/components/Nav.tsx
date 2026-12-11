"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";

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
  const { data } = useStore();
  if (path === "/valkommen") return null;
  return (
    <nav className="no-print sticky top-0 flex h-screen w-44 shrink-0 flex-col gap-0.5 border-r border-zinc-200 bg-white p-3">
      <Link href="/" className="mb-1 px-2 text-lg font-semibold tracking-tight">
        jobhunt
      </Link>
      <ProfileLink name={data.profile.preferredName || data.profile.name} />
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

/** Namnet visas först efter hydrering, eftersom det kommer från webbläsarens lagring. */
function ProfileLink({ name }: { name: string }) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  return (
    <Link href="/profil" className="mb-4 truncate px-2 text-xs text-zinc-500 hover:underline">
      {(mounted && name) || "Min profil"}
    </Link>
  );
}
