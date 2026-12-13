"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore, newJob, uid } from "@/lib/store";
import { CHANNELS, detectChannel } from "@/lib/options";
import type { Channel, ID, Origin } from "@/lib/types";
import { OptionSelect, TagPicker } from "@/components/ui";
import { OriginField } from "@/components/OriginField";
import { callApi, useAiStatus, ApiError, type ExtractResult } from "@/lib/ai-client";

/**
 * Nytt jobb: klistra in länken, appen läser annonsen och fyller i resten.
 * Utan AI fylls formuläret i för hand.
 */
export default function NewJobPage() {
  const router = useRouter();
  const store = useStore();
  const { upsert, ensureCompany, ensureTag, data } = store;
  const ai = useAiStatus();

  const [phase, setPhase] = useState<"link" | "paste" | "review">("link");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [adUrl, setAdUrl] = useState("");
  const [adText, setAdText] = useState("");
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [salary, setSalary] = useState("");
  const [channel, setChannel] = useState<Channel | null>(null);
  const [origin, setOrigin] = useState<Origin>("jag_sokte");
  const [originNote, setOriginNote] = useState("");
  const [tagIds, setTagIds] = useState<ID[]>([]);
  const [contact, setContact] = useState<{ name: string; title: string; email: string } | null>(null);

  const apply = (r: ExtractResult) => {
    setTitle(r.title);
    setCompanyName(r.company);
    setLocation(r.location);
    setDeadline(/^\d{4}-\d{2}-\d{2}$/.test(r.deadline) ? r.deadline : "");
    setSalary(r.salary);
    setChannel(r.channel);
    setAdText(r.adText);
    setTagIds([...r.industries.map((n) => ensureTag(n, "bransch").id), ...r.roleTypes.map((n) => ensureTag(n, "roll").id)]);
    if (r.contactName) setContact({ name: r.contactName, title: r.contactTitle, email: r.contactEmail });
    setPhase("review");
  };

  const extract = async (input: { url?: string; text?: string }) => {
    setErr("");
    setBusy(true);
    try {
      const r = await callApi<ExtractResult>(
        "/api/extract",
        {
          ...input,
          url: input.url ?? adUrl,
          existingIndustries: data.tags.filter((t) => t.kind === "bransch").map((t) => t.name),
          existingRoles: data.tags.filter((t) => t.kind === "roll").map((t) => t.name),
        },
        data.profile.accessKey,
      );
      if (!r.isJobAd) {
        setErr("Det där såg inte ut som en jobbannons. Klistra in själva annonstexten.");
        setPhase("paste");
        return;
      }
      apply(r);
    } catch (e) {
      if (e instanceof ApiError && e.code === "fetch_failed") {
        setPhase("paste");
        setErr(
          adUrl.includes("linkedin")
            ? "LinkedIn kräver inloggning, så appen kan inte läsa annonsen via länken. Använd tillägget \"Spara till jobhunt\" i webbläsaren när du står på annonsen, eller klistra in texten här."
            : "Kunde inte läsa sidan automatiskt. Klistra in annonstexten här.",
        );
      } else setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Annons skickad från webbläsartillägget: #import={url, title, text}
  const imported = useRef(false);
  useEffect(() => {
    if (imported.current || ai === null || !store.loaded) return;
    const m = window.location.hash.match(/^#import=(.*)$/);
    if (!m) return;
    imported.current = true;
    history.replaceState(null, "", window.location.pathname);
    try {
      const { url, text } = JSON.parse(decodeURIComponent(m[1])) as { url: string; title: string; text: string };
      /* eslint-disable react-hooks/set-state-in-effect */
      setAdUrl(url);
      setAdText(text);
      setChannel(detectChannel(url));
      /* eslint-enable react-hooks/set-state-in-effect */
      if (ai.ai) extract({ url, text });
      else setPhase("review");
    } catch {
      setErr("Kunde inte läsa annonsen från tillägget.");
    }
    // extract är en vanlig funktion i komponenten; körs bara en gång här.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, store.loaded]);

  const start = () => {
    setChannel(detectChannel(adUrl));
    if (ai?.ai) extract({ url: adUrl });
    else setPhase("paste");
  };

  const save = () => {
    const company = ensureCompany(companyName);
    const contactIds: ID[] = [];
    if (contact?.name) {
      const existing = data.contacts.find((c) => c.name.toLowerCase() === contact.name.toLowerCase());
      const id = existing?.id ?? uid();
      if (!existing)
        upsert("contacts", {
          id,
          name: contact.name,
          type: channel === "rekryterare" ? "extern_rekryterare" : "intern_rekryterare",
          title: contact.title,
          companyId: company?.id ?? null,
          email: contact.email,
          phone: "",
          linkedin: "",
          notes: "Kontaktperson i annonsen",
        });
      contactIds.push(id);
    }
    const job = newJob({
      title: title.trim(),
      companyId: company?.id ?? null,
      location,
      adUrl,
      adText,
      deadline: deadline || null,
      salary,
      channel,
      origin,
      originNote,
      stage: "intresserad",
      tagIds,
      contactIds,
    });
    upsert("jobs", job);
    router.push(`/jobb/${job.id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-xl font-semibold">Nytt jobb</h1>
      <p className="mb-5 text-sm text-zinc-500">
        {ai?.ai
          ? "Klistra in länken till annonsen så läser appen ut resten."
          : "Klistra in länken och annonstexten. Texten sparas i appen, så du har den kvar även när annonsen tas bort."}
      </p>

      {phase === "link" && busy && (
        <div className="card p-5 text-sm text-zinc-600">Läser annonsen…</div>
      )}

      {phase === "link" && !busy && (
        <div className="card space-y-3 p-5">
          <label className="label">Länk till annonsen</label>
          <div className="flex gap-2">
            <input
              className="input text-base"
              placeholder="https://www.linkedin.com/jobs/view/…"
              value={adUrl}
              autoFocus
              onChange={(e) => setAdUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && adUrl.trim() && start()}
            />
            <button className="btn-primary shrink-0" disabled={!adUrl.trim() || busy} onClick={start}>
              {busy ? "Läser annonsen…" : "Hämta annonsen"}
            </button>
          </div>
          <button className="text-sm text-zinc-500 hover:underline" onClick={() => setPhase("paste")}>
            Jag har ingen länk, klistra in text istället
          </button>
          {err && <p className="text-sm text-rose-700">{err}</p>}
        </div>
      )}

      {phase === "paste" && (
        <div className="card space-y-3 p-5">
          {err && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{err}</p>}
          <label className="label">Annonstext</label>
          <textarea
            className="input h-64 text-xs"
            placeholder="Markera allt på annonssidan och klistra in här. Det gör inget om menyer och annat skräp följer med."
            value={adText}
            autoFocus
            onChange={(e) => setAdText(e.target.value)}
          />
          <div className="flex gap-2">
            {ai?.ai ? (
              <button className="btn-primary" disabled={!adText.trim() || busy} onClick={() => extract({ text: adText })}>
                {busy ? "Läser annonsen…" : "Läs ut uppgifterna"}
              </button>
            ) : (
              <button className="btn-primary" disabled={!adText.trim()} onClick={() => setPhase("review")}>
                Fortsätt
              </button>
            )}
            <button className="btn" onClick={() => setPhase("review")}>
              Fyll i själv
            </button>
          </div>
        </div>
      )}

      {phase === "review" && (
        <div className="card space-y-4 p-5">
          {ai?.ai && adText && <p className="text-sm text-emerald-700">Uppgifterna är ifyllda från annonsen. Kontrollera och spara.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Titel</label>
              <input className="input text-base font-medium" value={title} onChange={(e) => setTitle(e.target.value)} />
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
              <label className="label">Bransch</label>
              <TagPicker kind="bransch" value={tagIds} onChange={setTagIds} placeholder="t.ex. Broadcast, AI…" />
            </div>
            <div>
              <label className="label">Rolltyp</label>
              <TagPicker kind="roll" value={tagIds} onChange={setTagIds} placeholder="t.ex. Koordinator…" />
            </div>
            {salary && (
              <div>
                <label className="label">Lön</label>
                <input className="input" value={salary} onChange={(e) => setSalary(e.target.value)} />
              </div>
            )}
            {contact && (
              <div className="sm:col-span-2 text-sm">
                <label className="label">Kontaktperson i annonsen</label>
                {contact.name}
                {contact.title && `, ${contact.title}`}
                {contact.email && ` · ${contact.email}`}
                <span className="text-zinc-500"> (läggs i adressboken)</span>
              </div>
            )}
            <div className="sm:col-span-2">
              <OriginField origin={origin} note={originNote} onChange={(o, n) => (setOrigin(o), setOriginNote(n))} />
            </div>
          </div>
          {adText && (
            <details>
              <summary className="cursor-pointer text-sm text-zinc-600">Annonstexten som sparas</summary>
              <textarea className="input mt-2 h-48 text-xs" value={adText} onChange={(e) => setAdText(e.target.value)} />
            </details>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn" onClick={() => router.back()}>
              Avbryt
            </button>
            <button className="btn-primary" disabled={!title.trim()} onClick={save}>
              Spara jobb
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
