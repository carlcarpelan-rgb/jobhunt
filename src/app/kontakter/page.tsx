"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { CONTACT_TYPES } from "@/lib/options";
import type { Contact, ContactType } from "@/lib/types";
import { Empty, OptionSelect } from "@/components/ui";

export default function ContactsPage() {
  const { data, company, upsert, remove, loaded } = useStore();
  const [type, setType] = useState<ContactType | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  if (!loaded) return null;

  const list = data.contacts
    .filter((c) => !type || c.type === type)
    .filter((c) => {
      const ql = q.toLowerCase();
      return !ql || c.name.toLowerCase().includes(ql) || (company(c.companyId)?.name ?? "").toLowerCase().includes(ql);
    })
    .sort((a, b) => a.name.localeCompare(b.name, "sv"));
  const jobsOf = (cid: string) => data.jobs.filter((j) => j.contactIds.includes(cid));

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Adressbok</h1>
      <div className="mb-4 grid max-w-xl gap-2 sm:grid-cols-2">
        <input className="input" placeholder="Sök namn eller företag" value={q} onChange={(e) => setQ(e.target.value)} />
        <OptionSelect options={CONTACT_TYPES} value={type} onChange={setType} placeholder="Alla typer" />
      </div>
      {list.length === 0 ? (
        <Empty>Inga kontakter än. Kontakter skapas från ett jobb, under Kontakter på jobbsidan.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) =>
            editing === c.id ? (
              <ContactEditor key={c.id} contact={c} onSave={(x) => (upsert("contacts", x), setEditing(null))} onCancel={() => setEditing(null)} />
            ) : (
              <div key={c.id} className="card p-4 text-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-zinc-500">
                      {CONTACT_TYPES[c.type]}
                      {c.title && ` · ${c.title}`}
                      {company(c.companyId) && ` · ${company(c.companyId)!.name}`}
                    </div>
                  </div>
                  <button className="text-xs text-zinc-500 hover:underline" onClick={() => setEditing(c.id)}>
                    ändra
                  </button>
                </div>
                <div className="mt-2 space-y-0.5 text-xs">
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="block text-sky-700 hover:underline">
                      {c.email}
                    </a>
                  )}
                  {c.phone && <div>{c.phone}</div>}
                  {c.linkedin && (
                    <a href={c.linkedin} target="_blank" rel="noreferrer" className="block text-sky-700 hover:underline">
                      LinkedIn
                    </a>
                  )}
                </div>
                {jobsOf(c.id).length > 0 && (
                  <div className="mt-3 border-t border-zinc-100 pt-2 text-xs">
                    <div className="label">Jobb</div>
                    {jobsOf(c.id).map((j) => (
                      <Link key={j.id} href={`/jobb/${j.id}`} className="block hover:underline">
                        {j.title} <span className="text-zinc-500">({company(j.companyId)?.name})</span>
                      </Link>
                    ))}
                  </div>
                )}
                {c.notes && <p className="mt-2 text-xs text-zinc-600">{c.notes}</p>}
                {jobsOf(c.id).length === 0 && (
                  <button className="mt-2 text-xs text-zinc-400 hover:text-rose-600" onClick={() => remove("contacts", c.id)}>
                    ta bort
                  </button>
                )}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}

function ContactEditor({ contact, onSave, onCancel }: { contact: Contact; onSave: (c: Contact) => void; onCancel: () => void }) {
  const { data } = useStore();
  const [c, setC] = useState(contact);
  return (
    <div className="card space-y-2 p-4">
      <input className="input" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
      <OptionSelect options={CONTACT_TYPES} value={c.type} onChange={(v) => setC({ ...c, type: v ?? "intern" })} />
      <select className="input" value={c.companyId ?? ""} onChange={(e) => setC({ ...c, companyId: e.target.value || null })}>
        <option value="">Inget företag</option>
        {data.companies.map((co) => (
          <option key={co.id} value={co.id}>
            {co.name}
          </option>
        ))}
      </select>
      <input className="input" placeholder="Titel" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} />
      <input className="input" placeholder="E-post" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
      <input className="input" placeholder="Telefon" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
      <input className="input" placeholder="LinkedIn" value={c.linkedin} onChange={(e) => setC({ ...c, linkedin: e.target.value })} />
      <textarea className="input" placeholder="Anteckningar" value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} />
      <div className="flex gap-2">
        <button className="btn-primary" onClick={() => onSave(c)}>
          Spara
        </button>
        <button className="btn" onClick={onCancel}>
          Avbryt
        </button>
      </div>
    </div>
  );
}
