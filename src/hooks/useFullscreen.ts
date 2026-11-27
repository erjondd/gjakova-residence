"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/** Toggle the Fullscreen API on an element (falls back gracefully where unsupported, e.g. iOS Safari). */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof document !== "undefined" && !!document.fullscreenEnabled);
    const onChange = () => setIsFullscreen(document.fullscreenElement === ref.current && !!ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch (err) {
      console.warn("Fullscreen request failed", err);
    }
  }, [ref]);

  return { isFullscreen, supported, toggle };
}
