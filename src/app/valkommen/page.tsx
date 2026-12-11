"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { sampleData } from "@/lib/sample";
import { CvImport } from "@/components/CvImport";
import { TagChip, TagPicker } from "@/components/ui";
import type { CvResult } from "@/lib/ai-client";

const STEPS = ["Om dig", "Ditt CV", "Vad du söker", "Klart"];

export default function WelcomePage() {
  const router = useRouter();
  const store = useStore();
  const { data, setProfile, ensureTag, loaded } = store;
  const p = data.profile;
  const [step, setStep] = useState(0);
  const [suggest, setSuggest] = useState<{ roles: string[]; industries: string[] }>({ roles: [], industries: [] });
  if (!loaded) return null;

  const cvDone = (r: CvResult | null) => {
    if (r) {
      setProfile({
        name: p.name || r.name,
        location: p.location || r.location,
        headline: p.headline || r.headline,
      });
      setSuggest({ roles: r.suggestedRoles, industries: r.suggestedIndustries });
    }
    setStep(2);
  };

  const finish = (withSample: boolean) => {
    if (withSample) {
      // Behåll CV och taggar från onboardingen.
      const s = sampleData();
      const names = new Set(s.tags.map((t) => `${t.kind}:${t.name.toLowerCase()}`));
      store.replaceAll({
        ...s,
        profile: { ...p, onboarded: true },
        cvVersions: data.cvVersions,
        tags: [...s.tags, ...data.tags.filter((t) => !names.has(`${t.kind}:${t.name.toLowerCase()}`))],
      });
    }
    else setProfile({ onboarded: true });
    router.push(withSample ? "/" : "/jobb/ny");
  };

  const firstName = p.preferredName || p.name.split(" ")[0];

  return (
    <div className="mx-auto max-w-xl py-10">
      <div className="mb-8 flex gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={`h-1 rounded ${i <= step ? "bg-zinc-900" : "bg-zinc-200"}`} />
            <div className={`mt-1 text-xs ${i === step ? "font-medium" : "text-zinc-400"}`}>{s}</div>
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="card space-y-4 p-6">
          <div>
            <h1 className="text-2xl font-semibold">Välkommen till jobhunt</h1>
            <p className="mt-1 text-sm text-zinc-600">
              Först lite om dig, så att appen och din coach vet vem den hjälper. Allt sparas bara här i din webbläsare.
            </p>
          </div>
          <div>
            <label className="label">Ditt namn</label>
            <input className="input" value={p.name} onChange={(e) => setProfile({ name: e.target.value })} autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Vad vill du kallas?</label>
              <input
                className="input"
                placeholder={p.name.split(" ")[0] || "t.ex. Kalle"}
                value={p.preferredName}
                onChange={(e) => setProfile({ preferredName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Pronomen (valfritt)</label>
              <input
                className="input"
                placeholder="t.ex. han, hon, hen"
                value={p.pronouns}
                onChange={(e) => setProfile({ pronouns: e.target.value })}
              />
            </div>
          </div>
          <button className="btn-primary" disabled={!p.name.trim()} onClick={() => setStep(1)}>
            Fortsätt
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="card space-y-4 p-6">
          <div>
            <h1 className="text-2xl font-semibold">Ditt CV{firstName ? `, ${firstName}` : ""}</h1>
            <p className="mt-1 text-sm text-zinc-600">
              Ditt grund-CV används för att matcha annonser och förbereda dig inför intervjuer. Du kan lägga till varianter med olika betoning
              senare.
            </p>
          </div>
          <CvImport onDone={cvDone} />
          <button className="text-sm text-zinc-500 hover:underline" onClick={() => setStep(2)}>
            Hoppa över så länge
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="card space-y-4 p-6">
          <div>
            <h1 className="text-2xl font-semibold">Vad söker du?</h1>
            <p className="mt-1 text-sm text-zinc-600">Du kan söka brett. Det här hjälper statistiken och coachen att förstå var du vill landa.</p>
          </div>
          <div>
            <label className="label">Kort om dig</label>
            <input
              className="input"
              placeholder="t.ex. Verksamhetsutvecklare med bakgrund i broadcast och AI"
              value={p.headline}
              onChange={(e) => setProfile({ headline: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Roller du är intresserad av</label>
            <TagPicker kind="roll" value={p.targetTagIds} onChange={(ids) => setProfile({ targetTagIds: ids })} placeholder="Skriv och tryck Enter" />
            {suggestions(suggest.roles, "roll")}
          </div>
          <div>
            <label className="label">Branscher</label>
            <TagPicker kind="bransch" value={p.targetTagIds} onChange={(ids) => setProfile({ targetTagIds: ids })} placeholder="Skriv och tryck Enter" />
            {suggestions(suggest.industries, "bransch")}
          </div>
          <div>
            <label className="label">Var vill du jobba?</label>
            <input
              className="input"
              placeholder="t.ex. Stockholm, gärna hybrid"
              value={p.location}
              onChange={(e) => setProfile({ location: e.target.value })}
            />
          </div>
          <button className="btn-primary" onClick={() => setStep(3)}>
            Fortsätt
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="card space-y-4 p-6">
          <h1 className="text-2xl font-semibold">Klart{firstName ? `, ${firstName}` : ""}!</h1>
          <p className="text-sm text-zinc-600">
            Nästa gång du ser ett jobb som verkar intressant: lägg in länken i jobhunt först, och sök därifrån. Då hamnar allt på ett ställe.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => finish(false)}>
              Lägg till mitt första jobb
            </button>
            {data.jobs.length === 0 && (
              <button className="btn" onClick={() => finish(true)}>
                Prova med exempeldata först
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  function suggestions(names: string[], kind: "roll" | "bransch") {
    const chosen = new Set(p.targetTagIds.map((id) => store.tag(id)?.name.toLowerCase()));
    const left = names.filter((n) => !chosen.has(n.toLowerCase()));
    if (!left.length) return null;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-zinc-500">
        Förslag från ditt CV:
        {left.map((n) => (
          <button
            key={n}
            onClick={() => setProfile({ targetTagIds: [...p.targetTagIds, ensureTag(n, kind).id] })}
            className="hover:opacity-70"
          >
            <TagChip tag={{ id: n, name: "+ " + n, kind, color: "bg-zinc-100 text-zinc-700" }} />
          </button>
        ))}
      </div>
    );
  }
}
