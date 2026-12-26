"use client";

import { useEffect, useState } from "react";

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  released: boolean;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

/**
 * Asks the phone to keep the screen on while a guided move plays (TAD §5.6).
 * Falls back silently when the browser or phone does not support Wake Lock.
 */
export function useWakeLock(active: boolean): boolean {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active || typeof navigator === "undefined") {
      setLocked(false);
      return;
    }

    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock?.request) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    async function requestLock() {
      try {
        const next = await nav.wakeLock!.request("screen");
        if (cancelled) {
          await next.release().catch(() => {});
          return;
        }
        sentinel = next;
        setLocked(true);
      } catch {
        setLocked(false);
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible" && !cancelled && (!sentinel || sentinel.released)) {
        void requestLock();
      }
    }

    void requestLock();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      setLocked(false);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [active]);

  return locked;
}
