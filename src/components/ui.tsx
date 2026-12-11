"use client";

import { useState } from "react";
import type { ID, Job, StageKey, Tag } from "@/lib/types";
import { PROGRESS_STAGES, STAGES, stageIndex, CLOSE_REASONS } from "@/lib/options";
import { useStore } from "@/lib/store";

/** Processindikator: steg X av Y som prickar. */
export function StageIndicator({ job, compact = false }: { job: Job; compact?: boolean }) {
  const closed = job.stage === "avslutad";
  const idx = stageIndex(job.stage);
  const total = PROGRESS_STAGES.length;
  return (
    <div className="flex items-center gap-1.5" title={closed ? "Avslutad" : `Steg ${idx + 1} av ${total}`}>
      <div className="flex gap-0.5">
        {PROGRESS_STAGES.map((s, i) => (
          <span
            key={s.key}
            className={`h-1.5 ${compact ? "w-2" : "w-3"} rounded-full ${
              closed ? (job.closeReason === "anstalld" ? "bg-emerald-400" : "bg-zinc-300") : i <= idx ? s.color : "bg-zinc-200"
            }`}
          />
        ))}
      </div>
      {!compact && (
        <span className="text-xs text-zinc-500">
          {closed ? (job.closeReason ? CLOSE_REASONS[job.closeReason] : "Avslutad") : `${idx + 1}/${total}`}
        </span>
      )}
    </div>
  );
}

export function StageSelect({ value, onChange }: { value: StageKey; onChange: (s: StageKey) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as StageKey)}>
      {STAGES.map((s) => (
        <option key={s.key} value={s.key}>
          {s.label}
        </option>
      ))}
    </select>
  );
}

/** Generisk dropdown från en Record<key,label>. */
export function OptionSelect<K extends string>({
  options,
  value,
  onChange,
  placeholder = "Välj…",
}: {
  options: Record<K, string>;
  value: K | null;
  onChange: (v: K | null) => void;
  placeholder?: string;
}) {
  return (
    <select className="input" value={value ?? ""} onChange={(e) => onChange((e.target.value || null) as K | null)}>
      <option value="">{placeholder}</option>
      {(Object.keys(options) as K[]).map((k) => (
        <option key={k} value={k}>
          {options[k]}
        </option>
      ))}
    </select>
  );
}

export function TagChip({ tag, onRemove }: { tag: Tag; onRemove?: () => void }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${tag.color}`}>
      {tag.name}
      {onRemove && (
        <button type="button" onClick={onRemove} className="opacity-60 hover:opacity-100" aria-label="Ta bort">
          ×
        </button>
      )}
    </span>
  );
}

/** Taggväljare i Notion-stil: skriv för att söka, Enter skapar ny tagg. */
export function TagPicker({
  kind,
  value,
  onChange,
  placeholder,
}: {
  kind: Tag["kind"];
  value: ID[];
  onChange: (ids: ID[]) => void;
  placeholder?: string;
}) {
  const { data, ensureTag, tag } = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const selected = value.map(tag).filter((t): t is Tag => !!t && t.kind === kind);
  const others = value.filter((id) => tag(id)?.kind !== kind);
  const candidates = data.tags.filter(
    (t) => t.kind === kind && !value.includes(t.id) && t.name.toLowerCase().includes(q.toLowerCase()),
  );
  const exact = data.tags.some((t) => t.kind === kind && t.name.toLowerCase() === q.trim().toLowerCase());

  const add = (id: ID) => {
    onChange([...value, id]);
    setQ("");
  };
  const create = () => {
    if (!q.trim()) return;
    add(ensureTag(q, kind).id);
  };

  return (
    <div className="relative">
      <div className="input flex min-h-9 flex-wrap items-center gap-1">
        {selected.map((t) => (
          <TagChip key={t.id} tag={t} onRemove={() => onChange([...others, ...selected.filter((s) => s.id !== t.id).map((s) => s.id)])} />
        ))}
        <input
          className="min-w-24 flex-1 bg-transparent text-sm outline-none"
          value={q}
          placeholder={selected.length ? "" : placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (candidates[0] && candidates[0].name.toLowerCase() === q.trim().toLowerCase()) add(candidates[0].id);
              else if (!exact) create();
            }
            if (e.key === "Backspace" && !q && selected.length) onChange(value.filter((id) => id !== selected.at(-1)!.id));
          }}
        />
      </div>
      {open && (candidates.length > 0 || (q.trim() && !exact)) && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-zinc-200 bg-white p-1 shadow-lg">
          {candidates.map((t) => (
            <button
              type="button"
              key={t.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t.id)}
              className="block w-full rounded px-2 py-1 text-left hover:bg-zinc-50"
            >
              <TagChip tag={t} />
            </button>
          ))}
          {q.trim() && !exact && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={create}
              className="block w-full rounded px-2 py-1 text-left text-sm text-zinc-600 hover:bg-zinc-50"
            >
              Skapa tagg <b>{q.trim()}</b>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function JobTags({ job }: { job: Job }) {
  const { tag } = useStore();
  const tags = job.tagIds.map(tag).filter((t): t is Tag => !!t);
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <TagChip key={t.id} tag={t} />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">{children}</div>;
}

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d.length === 10 ? d + "T00:00:00" : d).toLocaleDateString("sv-SE", { day: "numeric", month: "short" }) : "–";

export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString("sv-SE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
