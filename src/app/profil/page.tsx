"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { TagPicker } from "@/components/ui";

export default function ProfilePage() {
  const { data, setProfile, loaded } = useStore();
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
      <section className="card p-5 text-sm">
        <h2 className="mb-1 font-semibold">CV</h2>
        {cv ? (
          <p>
            {cv.name}, uppdaterat {new Date(cv.updatedAt).toLocaleDateString("sv-SE")}.{" "}
            <Link href="/material" className="underline">
              Hantera CV-versioner
            </Link>
          </p>
        ) : (
          <p>
            Inget CV uppladdat. <Link href="/valkommen" className="underline">Gå igenom introduktionen igen</Link> eller lägg till under{" "}
            <Link href="/material" className="underline">Mitt material</Link>.
          </p>
        )}
      </section>
    </div>
  );
}
