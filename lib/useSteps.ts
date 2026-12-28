"use client";

import { useEffect, useRef, useState } from "react";
import { addSteps, stepCounter } from "./steps";
import { update } from "./store";

type MotionPermissionAPI = {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export type StepSensorStatus = "idle" | "needs_permission" | "denied" | "unsupported" | "active";

// Lightweight global flusher so voice-triggered Finish/Pause flushes pending sensor steps
// identically to the manual button path (even when the user navigated away from Today).
let activeStepFlusher: (() => void) | null = null;

export function registerActiveStepFlusher(fn: () => void): () => void {
  activeStepFlusher = fn;
  return () => {
    if (activeStepFlusher === fn) activeStepFlusher = null;
  };
}

export function flushActiveSteps(): void {
  activeStepFlusher?.();
}

export function isDeviceMotionSupported(): boolean {
  return typeof window !== "undefined" && "DeviceMotionEvent" in window;
}

export async function requestStepPermission(): Promise<"granted" | "denied" | "unsupported"> {
  if (!isDeviceMotionSupported()) return "unsupported";
  const motion = globalThis.DeviceMotionEvent as unknown as MotionPermissionAPI | undefined;
  if (typeof motion?.requestPermission === "function") {
    try {
      const result = await motion.requestPermission();
      return result === "granted" ? "granted" : "denied";
    } catch {
      return "denied";
    }
  }
  return "granted";
}

/**
 * Optional foreground walking step counter hook adapted from Akash's lib/useSteps.ts.
 * - Starts listeners ONLY when `active` is true AND user explicitly opted in (`enabled`).
 * - Scopes flushed updates to the active `sessionStarted` so steps never leak into a later session.
 * - Releases listeners cleanly on pause, completion, or unmount (zero duplicate listeners).
 * - Never sends sensor data externally or fabricates steps.
 */
export function useSteps(active: boolean, enabled: boolean, sessionStarted?: number) {
  const [status, setStatus] = useState<StepSensorStatus>("idle");
  const flushRef = useRef<() => void>(() => {});
  const grantedRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      grantedRef.current = false;
      setStatus("idle");
      return;
    }
    if (!isDeviceMotionSupported()) {
      setStatus("unsupported");
      return;
    }
    if (!active) {
      return;
    }

    const motion = globalThis.DeviceMotionEvent as unknown as MotionPermissionAPI | undefined;
    if (typeof motion?.requestPermission === "function" && !grantedRef.current) {
      setStatus("needs_permission");
      return;
    }

    setStatus("active");
    const count = stepCounter();
    let pendingSteps = 0;
    let sawEvent = false;
    const expectedStart = sessionStarted;

    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      sawEvent = true;
      pendingSteps += count(Math.hypot(a.x, a.y, a.z), Date.now());
    };

    const flush = () => {
      if (!sawEvent) return;
      const delta = pendingSteps;
      pendingSteps = 0;
      sawEvent = false;
      update((s) => {
        if (!s.timer || s.timer.activity !== "walk") return {};
        if (expectedStart !== undefined && s.timer.started !== expectedStart) return {};
        return { timer: addSteps(s.timer, delta, Date.now()) };
      });
    };

    flushRef.current = flush;
    const unregister = registerActiveStepFlusher(flush);
    window.addEventListener("devicemotion", onMotion);
    document.addEventListener("visibilitychange", flush);
    const interval = window.setInterval(flush, 1000);

    return () => {
      flush();
      unregister();
      flushRef.current = () => {};
      window.removeEventListener("devicemotion", onMotion);
      document.removeEventListener("visibilitychange", flush);
      window.clearInterval(interval);
    };
  }, [active, enabled, sessionStarted]);

  async function enableWithPermission(): Promise<StepSensorStatus> {
    const perm = await requestStepPermission();
    if (perm === "granted") {
      grantedRef.current = true;
      setStatus("active");
      return "active";
    }
    if (perm === "unsupported") {
      setStatus("unsupported");
      return "unsupported";
    }
    setStatus("denied");
    return "denied";
  }

  return { status, flushRef, enableWithPermission };
}
