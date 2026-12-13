"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { useState } from "react";
import { TagPicker } from "@/components/ui";
import { CvImport } from "@/components/CvImport";

export default function ProfilePage() {
  const { data, setProfile, loaded } = useStore();
  const [done, setDone] = useState(false);
  if (!loaded) return null;
  const p = data.profile;
  const cv = data.cvVersions.find((c) => c.name === "Grund-CV") ?? data.cvVersions[0];
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-xl font-semibold">Min profil</h1>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label className="label">Namn</label>
          <input className="input" value={p.name} onChange={(e) => setProfile({ name: e.target.value })} />
        </div>
        <div>
          <label className="label">Vill kallas</label>
          <input className="input" value={p.preferredName} onChange={(e) => setProfile({ preferredName: e.target.value })} />
        </div>
        <div>
          <label className="label">Pronomen</label>
          <input className="input" value={p.pronouns} onChange={(e) => setProfile({ pronouns: e.target.value })} />
        </div>
        <div>
          <label className="label">Var vill du jobba?</label>
          <input className="input" value={p.location} onChange={(e) => setProfile({ location: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Kort om dig</label>
          <input className="input" value={p.headline} onChange={(e) => setProfile({ headline: e.target.value })} />
        </div>
        <div>
          <label className="label">Roller du söker</label>
          <TagPicker kind="roll" value={p.targetTagIds} onChange={(ids) => setProfile({ targetTagIds: ids })} />
        </div>
        <div>
          <label className="label">Branscher</label>
          <TagPicker kind="bransch" value={p.targetTagIds} onChange={(ids) => setProfile({ targetTagIds: ids })} />
        </div>
      </section>
      <section className="card space-y-3 p-5 text-sm">
        <h2 className="font-semibold">CV</h2>
        {cv ? (
          <p>
            {cv.name}, uppdaterat {new Date(cv.updatedAt).toLocaleDateString("sv-SE")}. Ladda upp en ny fil nedan för att ersätta det, eller{" "}
            <Link href="/material" className="underline">
              hantera alla CV-versioner
            </Link>
            .
          </p>
        ) : (
          <p>Inget CV uppladdat än.</p>
        )}
        {done && <p className="text-emerald-700">CV:t är sparat.</p>}
        <CvImport versionName={cv?.name ?? "Grund-CV"} onDone={() => setDone(true)} />
      </section>
    </div>
  );
}
