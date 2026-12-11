"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore, newJob, today } from "@/lib/store";
import { CHANNELS, ORIGINS, detectChannel } from "@/lib/options";
import type { Channel, ID, Origin, StageKey } from "@/lib/types";
import { OptionSelect, StageSelect, TagPicker } from "@/components/ui";

/** Snabbregistrering: för över annonsen till appen innan du söker. */
export default function NewJobPage() {
  const router = useRouter();
  const { upsert, ensureCompany, data } = useStore();
  const [adUrl, setAdUrl] = useState("");
  const [adText, setAdText] = useState("");
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [channel, setChannel] = useState<Channel | null>(null);
  const [origin, setOrigin] = useState<Origin | null>("jag_sokte");
  const [stage, setStage] = useState<StageKey>("intresserad");
  const [tagIds, setTagIds] = useState<ID[]>([]);

  const onUrl = (v: string) => {
    setAdUrl(v);
    if (!channel) setChannel(detectChannel(v));
  };

  // Enkel hjälp: första raderna i en inklistrad annons är oftast titel och företag.
  const guessFromText = (text: string) => {
    setAdText(text);
    if (title || !text.trim()) return;
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines[0] && lines[0].length < 90) setTitle(lines[0]);
    if (lines[1] && lines[1].length < 60 && !companyName) setCompanyName(lines[1]);
  };

  const save = () => {
    const company = ensureCompany(companyName);
    const job = newJob({
      title: title.trim(),
      companyId: company?.id ?? null,
      location,
      adUrl,
      adText,
      deadline: deadline || null,
      channel,
      origin,
      stage,
      appliedDate: stage === "intresserad" ? null : today(),
      tagIds,
    });
    upsert("jobs", job);
    router.push(`/jobb/${job.id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-xl font-semibold">Nytt jobb</h1>
      <p className="mb-5 text-sm text-zinc-500">
        Klistra in länken och annonstexten. Texten sparas i appen, så du har den kvar även när annonsen tas bort.
      </p>
      <div className="card space-y-4 p-5">
        <div>
          <label className="label">Länk till annonsen</label>
          <input className="input" placeholder="https://…" value={adUrl} onChange={(e) => onUrl(e.target.value)} />
        </div>
        <div>
          <label className="label">Annonstext</label>
          <textarea
            className="input h-40 font-mono text-xs"
            placeholder="Markera all text i annonsen och klistra in här"
            value={adText}
            onChange={(e) => guessFromText(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Titel</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label">Företag</label>
            <input className="input" list="companies" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            <datalist id="companies">
              {data.companies.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label">Ort</label>
            <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div>
            <label className="label">Sista ansökningsdag</label>
            <input type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
          <div>
            <label className="label">Kanal</label>
            <OptionSelect options={CHANNELS} value={channel} onChange={setChannel} />
          </div>
          <div>
            <label className="label">Ursprung</label>
            <OptionSelect options={ORIGINS} value={origin} onChange={setOrigin} />
          </div>
          <div>
            <label className="label">Bransch</label>
            <TagPicker kind="bransch" value={tagIds} onChange={setTagIds} placeholder="t.ex. Broadcast, AI…" />
          </div>
          <div>
            <label className="label">Rolltyp</label>
            <TagPicker kind="roll" value={tagIds} onChange={setTagIds} placeholder="t.ex. Koordinator…" />
          </div>
          <div>
            <label className="label">Steg</label>
            <StageSelect value={stage} onChange={setStage} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button className="btn" onClick={() => router.back()}>
            Avbryt
          </button>
          <button className="btn-primary" disabled={!title.trim()} onClick={save}>
            Spara jobb
          </button>
        </div>
      </div>
    </div>
  );
}
