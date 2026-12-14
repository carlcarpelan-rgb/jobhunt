"use client";

import { useEffect, useState } from "react";
import type { ExtractResult } from "@/app/api/extract/route";
import type { CvResult } from "@/app/api/cv/route";

export type { ExtractResult, CvResult };

export interface AiStatus {
  ai: boolean;
  accessKeyRequired: boolean;
}

let cached: Promise<AiStatus> | null = null;

/** Talar om ifall AI-funktionerna är påslagna på servern. */
export function useAiStatus() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  useEffect(() => {
    cached ??= fetch("/api/status")
      .then((r) => r.json())
      .catch(() => ({ ai: false, accessKeyRequired: false }));
    cached.then(setStatus);
  }, []);
  return status;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function callApi<T>(path: string, body: unknown, accessKey: string): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(accessKey ? { "x-jobhunt-key": accessKey } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (json.error) throw new ApiError(json.error, json.message ?? json.error);
    if (res.status === 504) throw new ApiError("timeout", "AI:n tog för lång tid på sig. Försök igen.");
    if (res.status === 413) throw new ApiError("too_large", "Det var för mycket text på en gång.");
    throw new ApiError("error", `Något gick fel (felkod ${res.status}).`);
  }
  return json as T;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export type { MatchResult, PrepResult, FollowUpResult, LetterResult, LetterQuestionsResult } from "@/app/api/coach/route";
