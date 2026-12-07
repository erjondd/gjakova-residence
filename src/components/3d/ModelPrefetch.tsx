"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { buildingConfig } from "@/config/building";

/**
 * Warms the browser cache with the 3D model while the visitor reads other pages, so opening the
 * 3D explorer is instant. Skipped on pages that load the model themselves and on data-saver connections.
 */
export default function ModelPrefetch() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === "/" || pathname.startsWith("/building")) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
    const urls = [buildingConfig.previewModelUrl, buildingConfig.modelUrl];
    // HD is only used on desktops; warm it too when the device looks like one.
    if (!window.matchMedia("(pointer: coarse)").matches) urls.push(buildingConfig.hdModelUrl);
    const run = () => urls.forEach((u) => fetch(u, { priority: "low" } as RequestInit).catch(() => undefined));
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(run, { timeout: 4000 }) : window.setTimeout(run, 2500);
    return () => (idle ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, [pathname]);
  return null;
}
