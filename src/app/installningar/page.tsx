"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { sampleData } from "@/lib/sample";
import { TagChip } from "@/components/ui";
import { useAiStatus } from "@/lib/ai-client";
import type { Tag } from "@/lib/types";

const KIND_LABEL: Record<Tag["kind"], string> = { bransch: "Bransch", roll: "Rolltyp", ovrigt: "Övrigt" };

export default function SettingsPage() {
  const { data, replaceAll, upsert, remove, loaded, setProfile } = useStore();
  const ai = useAiStatus();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  if (!loaded) return null;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `jobhunt-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const importJson = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text());
      if (!Array.isArray(parsed.jobs)) throw new Error();
      if (!confirm("Ersätta all nuvarande data med filens innehåll?")) return;
      replaceAll(parsed);
      setMsg(`Importerade ${parsed.jobs.length} jobb.`);
    } catch {
      setMsg("Filen kunde inte läsas.");
    }
  };

  const usage = (id: string) => data.jobs.filter((j) => j.tagIds.includes(id)).length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-xl font-semibold">Inställningar</h1>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">AI-funktioner</h2>
        {ai === null ? (
          <p className="text-sm text-zinc-500">Kontrollerar…</p>
        ) : ai.ai ? (
          <p className="text-sm text-emerald-700">På. Annonser och CV läses automatiskt.</p>
        ) : (
          <p className="text-sm text-zinc-600">
            Av. Lägg till miljövariabeln <code>ANTHROPIC_API_KEY</code> i Vercel (Settings → Environment Variables) och gör en ny deploy.
          </p>
        )}
        {ai?.accessKeyRequired && (
          <div>
            <label className="label">Åtkomstnyckel</label>
            <input
              className="input max-w-sm"
              type="password"
              placeholder="Samma värde som JOBHUNT_ACCESS_KEY i Vercel"
              value={data.profile.accessKey}
              onChange={(e) => setProfile({ accessKey: e.target.value })}
            />
          </div>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Din data</h2>
        <p className="text-sm text-zinc-600">
          I den här första versionen sparas allt i din webbläsare på den här datorn. Exportera en säkerhetskopia då och då. Inloggning och
          lagring i molnet kommer i en senare version.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={exportJson}>
            Exportera (JSON)
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Importera…
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
          />
          <button
            className="btn"
            onClick={() => {
              if (data.jobs.length && !confirm("Ersätta din data med exempeldata?")) return;
              replaceAll({ ...sampleData(), profile: data.profile });
              setMsg("Exempeldata laddad.");
            }}
          >
            Ladda exempeldata
          </button>
          <button
            className="btn text-rose-700"
            onClick={() => {
              if (confirm("Radera ALL data? Det går inte att ångra.")) {
                replaceAll({ ...data, profile: { ...data.profile, onboarded: false }, jobs: [], companies: [], contacts: [], tags: [], events: [], meetings: [], cvVersions: [], coverLetters: [] });
                setMsg("All data raderad.");
              }
            }}
          >
            Radera allt
          </button>
        </div>
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        <p className="text-xs text-zinc-500">
          {data.jobs.length} jobb · {data.contacts.length} kontakter · {data.companies.length} företag · {data.tags.length} taggar
        </p>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-semibold">Taggar</h2>
        <p className="mb-3 text-sm text-zinc-600">Taggar skapas när du skriver dem på ett jobb. Här kan du byta namn eller ta bort dem.</p>
        {(Object.keys(KIND_LABEL) as Tag["kind"][]).map((k) => {
          const tags = data.tags.filter((t) => t.kind === k);
          return (
            <div key={k} className="mb-4">
              <div className="label">{KIND_LABEL[k]}</div>
              {tags.length === 0 && <p className="text-sm text-zinc-400">Inga än.</p>}
              <ul className="space-y-1">
                {tags.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-sm">
                    <TagChip tag={t} />
                    <input
                      className="input max-w-56 py-0.5"
                      value={t.name}
                      onChange={(e) => upsert("tags", { ...t, name: e.target.value })}
                    />
                    <span className="text-xs text-zinc-500">{usage(t.id)} jobb</span>
                    <button
                      className="text-xs text-zinc-400 hover:text-rose-600"
                      onClick={() => {
                        data.jobs.filter((j) => j.tagIds.includes(t.id)).forEach((j) => upsert("jobs", { ...j, tagIds: j.tagIds.filter((x) => x !== t.id) }));
                        remove("tags", t.id);
                      }}
                    >
                      ta bort
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}
