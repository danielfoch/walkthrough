"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * The pipeline runs out of band, so the page refreshes itself while a report is
 * in flight. Server-side rendering does the rest — no status endpoint needed.
 */
export function StatusPoller({ intervalMs = 6000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const id = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
