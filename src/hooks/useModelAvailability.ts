"use client";

import { useEffect, useState } from "react";

export type ModelAvailability = "checking" | "available" | "missing";

const cache = new Map<string, ModelAvailability>();

/**
 * Checks whether a model file exists before handing it to the GLTF loader, so a missing
 * file shows a graceful fallback instead of a crash. Network/CORS errors are treated as
 * "available" and left to the loader's own error handling.
 */
export function useModelAvailability(url: string | null | undefined): ModelAvailability {
  const [state, setState] = useState<ModelAvailability>(() => (url ? cache.get(url) ?? "checking" : "missing"));

  useEffect(() => {
    if (!url) {
      setState("missing");
      return;
    }
    const cached = cache.get(url);
    if (cached) {
      setState(cached);
      return;
    }
    let cancelled = false;
    setState("checking");
    fetch(url, { method: "HEAD" })
      .then((res) => {
        const type = res.headers.get("content-type") ?? "";
        // Next.js serves an HTML 404 page for missing files in /public.
        const result: ModelAvailability = res.ok && !type.includes("text/html") ? "available" : "missing";
        cache.set(url, result);
        if (!cancelled) setState(result);
      })
      .catch(() => {
        if (!cancelled) setState("available");
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return state;
}
