"use client";

import { useState } from "react";
import { useStore, uid } from "@/lib/store";
import { callApi, fileToBase64, useAiStatus, type CvResult } from "@/lib/ai-client";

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

  const run = async (input: { pdfBase64?: string; text?: string }) => {
    setErr("");
    if (!ai?.ai) {
      if (input.text) save(input.text, null);
      else setErr("För att läsa PDF behövs AI-funktionen. Klistra in texten från ditt CV istället, eller hoppa över.");
      return;
    }
    setBusy(true);
    try {
      const r = await callApi<CvResult>("/api/cv", input, data.profile.accessKey);
      save(r.text, r);
    } catch (e) {
      setErr((e as Error).message);
      if (input.text) save(input.text, null);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (f: File) => {
    setFileName(f.name);
    if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
      if (f.size > 20_000_000) return setErr("Filen är för stor (max 20 MB).");
      await run({ pdfBase64: await fileToBase64(f) });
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
        <span className="text-xs text-zinc-500">{ai?.ai ? "AI läser ut innehållet och föreslår roller och branscher" : "PDF kräver att AI är påslaget"}</span>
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
