"use client";

import { useState } from "react";
import type { Contact, ContactType, ID } from "@/lib/types";
import { useStore, uid } from "@/lib/store";
import { CONTACT_TYPES } from "@/lib/options";
import { OptionSelect } from "./ui";

/** Välj befintlig kontakt eller skapa en ny direkt. */
export function ContactPicker({
  exclude,
  defaultCompanyId,
  onPick,
}: {
  exclude: ID[];
  defaultCompanyId: ID | null;
  onPick: (id: ID) => void;
}) {
  const { data, upsert, company } = useStore();
  const [mode, setMode] = useState<"pick" | "new">("pick");
  const [draft, setDraft] = useState<Contact>(() => blank(defaultCompanyId));
  const options = data.contacts
    .filter((c) => !exclude.includes(c.id))
    .sort((a, b) => Number(b.companyId === defaultCompanyId) - Number(a.companyId === defaultCompanyId));

  if (mode === "pick")
    return (
      <div className="flex gap-2">
        <select
          className="input"
          value=""
          onChange={(e) => {
            if (e.target.value === "__new") setMode("new");
            else if (e.target.value) onPick(e.target.value);
          }}
        >
          <option value="">+ Koppla kontakt…</option>
          <option value="__new">Ny kontakt…</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {company(c.companyId) ? `(${company(c.companyId)!.name})` : ""}
            </option>
          ))}
        </select>
      </div>
    );

  return (
    <div className="space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <input className="input" placeholder="Namn" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
        <OptionSelect<ContactType>
          options={CONTACT_TYPES}
          value={draft.type}
          onChange={(v) => setDraft({ ...draft, type: v ?? "intern" })}
        />
        <input className="input" placeholder="Titel" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <input className="input" placeholder="E-post" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
        <input className="input" placeholder="Telefon" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
        <input className="input" placeholder="LinkedIn-länk" value={draft.linkedin} onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })} />
      </div>
      <div className="flex gap-2">
        <button
          className="btn-primary"
          disabled={!draft.name.trim()}
          onClick={() => {
            upsert("contacts", draft);
            onPick(draft.id);
            setDraft(blank(defaultCompanyId));
            setMode("pick");
          }}
        >
          Spara kontakt
        </button>
        <button className="btn" onClick={() => setMode("pick")}>
          Avbryt
        </button>
      </div>
    </div>
  );
}

const blank = (companyId: ID | null): Contact => ({
  id: uid(),
  name: "",
  type: "intern_rekryterare",
  title: "",
  companyId,
  email: "",
  phone: "",
  linkedin: "",
  notes: "",
});
