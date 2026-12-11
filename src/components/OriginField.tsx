"use client";

import type { Origin } from "@/lib/types";
import { ORIGINS } from "@/lib/options";

const CONTACTED = (Object.keys(ORIGINS) as Origin[]).filter((o) => o !== "jag_sokte");

/** De flesta jobb söker du själv. Bara om någon kontaktade dig behövs mer information. */
export function OriginField({
  origin,
  note,
  onChange,
}: {
  origin: Origin | null;
  note: string;
  onChange: (origin: Origin, note: string) => void;
}) {
  const contacted = !!origin && origin !== "jag_sokte";
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={contacted}
          onChange={(e) => onChange(e.target.checked ? "extern_rekryterare" : "jag_sokte", e.target.checked ? note : "")}
        />
        Någon kontaktade mig om jobbet (jag sökte det inte själv)
      </label>
      {contacted && (
        <div className="grid gap-2 sm:grid-cols-[220px_1fr]">
          <select className="input" value={origin!} onChange={(e) => onChange(e.target.value as Origin, note)}>
            {CONTACTED.map((o) => (
              <option key={o} value={o}>
                {ORIGINS[o]}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Vem, när och varför? t.ex. Anna på Talangpartner ringde 3/12"
            value={note}
            onChange={(e) => onChange(origin!, e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
