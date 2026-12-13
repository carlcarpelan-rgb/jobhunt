"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore, uid } from "@/lib/store";
import type { CvVersion } from "@/lib/types";
import { Empty, TagPicker, fmtDate } from "@/components/ui";
import { CvImport } from "@/components/CvImport";

export default function MaterialPage() {
  const { data, upsert, remove, loaded, company } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadName, setUploadName] = useState("");
  if (!loaded) return null;

  const addCv = () => {
    const cv: CvVersion = { id: uid(), name: "Ny CV-version", focus: "", content: "", fileUrl: "", tagIds: [], updatedAt: new Date().toISOString() };
    upsert("cvVersions", cv);
    setOpen(cv.id);
  };
  const usedBy = (pred: (j: (typeof data.jobs)[0]) => boolean) => data.jobs.filter(pred);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section>
        <header className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">CV-versioner</h1>
            <p className="text-sm text-zinc-500">Samma grund, olika betoning beroende på bransch eller roll.</p>
          </div>
          <div className="flex gap-2">
            <button className="btn" onClick={() => setUploading(!uploading)}>
              Ladda upp CV
            </button>
            <button className="btn-primary" onClick={addCv}>
              + Tom CV-version
            </button>
          </div>
        </header>
        {uploading && (
          <div className="card mb-3 space-y-3 p-4">
            <div>
              <label className="label">Namn på versionen</label>
              <input
                className="input max-w-sm"
                placeholder="t.ex. AI och verksamhetsutveckling"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
              />
              <p className="mt-1 text-xs text-zinc-500">Har en version redan det namnet ersätts den.</p>
            </div>
            <CvImport
              versionName={uploadName.trim() || "Grund-CV"}
              onDone={() => {
                setUploading(false);
                setUploadName("");
              }}
            />
          </div>
        )}
        {data.cvVersions.length === 0 ? (
          <Empty>Inga CV-versioner än.</Empty>
        ) : (
          <div className="space-y-3">
            {data.cvVersions.map((cv) => {
              const jobs = usedBy((j) => j.cvVersionId === cv.id);
              const set = (p: Partial<CvVersion>) => upsert("cvVersions", { ...cv, ...p, updatedAt: new Date().toISOString() });
              return (
                <div key={cv.id} className="card p-4">
                  <div className="flex items-center justify-between gap-3">
                    <input className="flex-1 bg-transparent font-medium outline-none" value={cv.name} onChange={(e) => set({ name: e.target.value })} />
                    <span className="text-xs text-zinc-500">
                      Använd i {jobs.length} jobb · uppdaterad {fmtDate(cv.updatedAt)}
                    </span>
                    <button className="btn" onClick={() => setOpen(open === cv.id ? null : cv.id)}>
                      {open === cv.id ? "Stäng" : "Öppna"}
                    </button>
                  </div>
                  {open === cv.id && (
                    <div className="mt-3 space-y-3">
                      <div>
                        <label className="label">Vad den här versionen lyfter fram</label>
                        <input className="input" value={cv.focus} onChange={(e) => set({ focus: e.target.value })} />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="label">Passar för bransch</label>
                          <TagPicker kind="bransch" value={cv.tagIds} onChange={(tagIds) => set({ tagIds })} />
                        </div>
                        <div>
                          <label className="label">Passar för rolltyp</label>
                          <TagPicker kind="roll" value={cv.tagIds} onChange={(tagIds) => set({ tagIds })} />
                        </div>
                      </div>
                      <div>
                        <label className="label">Länk till filen (Google Drive, Dropbox…)</label>
                        <input className="input" value={cv.fileUrl} onChange={(e) => set({ fileUrl: e.target.value })} />
                      </div>
                      <div>
                        <label className="label">Innehållet i CV:t (det är den här texten AI-coachen läser)</label>
                        <textarea className="input h-64 font-mono text-xs" value={cv.content} onChange={(e) => set({ content: e.target.value })} />
                      </div>
                      {jobs.length > 0 && (
                        <div className="text-sm">
                          <div className="label">Använd i</div>
                          {jobs.map((j) => (
                            <Link key={j.id} href={`/jobb/${j.id}`} className="block hover:underline">
                              {j.title} ({company(j.companyId)?.name})
                            </Link>
                          ))}
                        </div>
                      )}
                      {jobs.length === 0 && (
                        <button className="text-xs text-rose-600" onClick={() => remove("cvVersions", cv.id)}>
                          Ta bort version
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Personliga brev</h2>
        {data.coverLetters.length === 0 ? (
          <Empty>Personliga brev skapas från jobbsidan, under Inskickat material.</Empty>
        ) : (
          <div className="card divide-y divide-zinc-100">
            {data.coverLetters.map((l) => {
              const jobs = usedBy((j) => j.coverLetterId === l.id);
              return (
                <div key={l.id} className="flex items-center justify-between p-3 text-sm">
                  <div>
                    <div className="font-medium">{l.title}</div>
                    <div className="text-xs text-zinc-500">{l.content.slice(0, 120) || "Tomt"}</div>
                  </div>
                  <div className="text-xs">
                    {jobs.map((j) => (
                      <Link key={j.id} href={`/jobb/${j.id}`} className="block hover:underline">
                        {company(j.companyId)?.name ?? j.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
