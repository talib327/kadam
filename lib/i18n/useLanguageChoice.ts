"use client";

import { useEffect, useRef, useState } from "react";
import { loadMessages } from "./loadMessages";
import type { Lang } from "./languages";

export function useLanguageChoice(apply: (lang: Lang) => void) {
  const generation = useRef(0);
  const [pending, setPending] = useState<Lang | null>(null);
  const [failed, setFailed] = useState<Lang | null>(null);
  useEffect(() => () => { generation.current++; }, []);

  async function choose(lang: Lang) {
    const id = ++generation.current;
    setPending(lang);
    setFailed(null);
    try {
      await loadMessages(lang);
    } catch {
      if (id === generation.current) {
        setPending(null);
        setFailed(lang);
      }
      return;
    }
    if (id !== generation.current) return;
    setPending(null);
    apply(lang);
  }

  return { choose, pending, failed };
}
