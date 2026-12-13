"use client";

import { useState } from "react";
import { useStore, uid } from "@/lib/store";
import { callApi, useAiStatus, type CvResult } from "@/lib/ai-client";
import { extractPdfText } from "@/lib/pdf";

/**
 * Ladda upp eller klistra in CV. Med AI påslaget läses PDF:er och förslag på roller och branscher tas fram.
 * Sparar CV:t som en CV-version ("Grund-CV").
 */
export function CvImport({
  onDone,
  versionName = "Grund-CV",
  compact = false,
}: {
  onDone: (r: CvResult | null) => void;
  /** Namnet på CV-versionen som skapas eller ersätts. */
  versionName?: string;
  compact?: boolean;
}) {
  const { data, upsert } = useStore();
  const ai = useAiStatus();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fileName, setFileName] = useState("");

  const save = (content: string, result: CvResult | null) => {
    const existing = data.cvVersions.find((c) => c.name === versionName);
    upsert("cvVersions", {
      id: existing?.id ?? uid(),
      name: versionName,
      focus: result?.headline ?? existing?.focus ?? "",
      content,
      fileUrl: existing?.fileUrl ?? "",
      tagIds: existing?.tagIds ?? [],
      updatedAt: new Date().toISOString(),
    });
    onDone(result);
  };

  /** Sparar alltid CV-texten. Med AI på tas dessutom förslag på roller och branscher fram. */
  const run = async (input: { text: string }) => {
    setErr("");
    if (!ai?.ai) return save(input.text, null);
    setBusy(true);
    try {
      const r = await callApi<CvResult>("/api/cv", input, data.profile.accessKey);
      save(r.text, r);
    } catch (e) {
      // CV:t sparas ändå, bara förslagen uteblir.
      setErr(`CV:t är sparat, men förslagen kunde inte tas fram: ${(e as Error).message}`);
      save(input.text, null);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (f: File) => {
    setFileName(f.name);
    setErr("");
    if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
      setBusy(true);
      let t = "";
      try {
        t = await extractPdfText(f);
      } catch {
        setBusy(false);
        return setErr("Kunde inte öppna PDF:en. Klistra in texten istället.");
      }
      setBusy(false);
      if (t.length < 100) return setErr("PDF:en verkar vara en inskannad bild utan text. Klistra in texten istället.");
      setText(t);
      await run({ text: t });
    } else {
      const t = await f.text();
      setText(t);
      await run({ text: t });
    }
  };

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm text-zinc-600 hover:border-zinc-400">
        <span className="font-medium">{busy ? "Läser ditt CV…" : fileName || "Välj CV-fil (PDF eller text)"}</span>
        <span className="text-xs text-zinc-500">{ai?.ai ? "PDF eller textfil. AI föreslår sedan roller och branscher." : "PDF eller textfil"}</span>
        <input
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain"
          className="hidden"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
      </label>
      {err && <p className="text-sm text-rose-700">{err}</p>}
      {!compact && (
        <>
          <div className="text-center text-xs text-zinc-400">eller klistra in texten</div>
          <textarea className="input h-32 text-xs" placeholder="Klistra in ditt CV här" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary" disabled={busy || !text.trim()} onClick={() => run({ text })}>
            {busy ? "Läser…" : "Använd texten"}
          </button>
        </>
      )}
    </div>
  );
}
