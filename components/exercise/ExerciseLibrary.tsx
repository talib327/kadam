"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { EXERCISE_CATALOG, EXERCISE_CATEGORIES, filterExercisesByCategory } from "@/lib/exercise/catalog";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import type { GuideMove } from "@/lib/exercise/guideTypes";
import type { ExerciseCategory, ExerciseItem } from "@/lib/exercise/types";
import {
  createExerciseConfirm,
  doesConfirmationSnapshotMatch,
  isConfirmationValid,
  resolveDisplayedExercise,
  toConfirmationSnapshot,
  type ConfirmationSnapshot,
  type PendingExerciseConfirm,
} from "@/lib/exercise/voiceResolver";
import {
  filterVideoGuides,
  getGuideMediaUrl,
  getVideoGuideDisplayName,
  resolveDisplayedVideoGuide,
  VIDEO_GUIDES,
  type VideoGuide,
  type VideoGuideGroup,
} from "@/lib/exercise/videoGuides";
import type { Activity, Lang } from "@/lib/types";
import type { ExerciseAction } from "@/lib/voice/contract";
import type { Messages } from "@/messages";
import { BATCH45_MESSAGES } from "@/messages/batch45";
import { Heading } from "@/components/Heading";
import { Icon } from "../design/art";
import { BackToToday, designText, field, panel, primary, secondary } from "../design/ui";
import type { VoiceActionResult } from "./ExercisePlayer";
import { GuideFrame } from "./GuideFrame";
import { GuideFigure } from "./GuideFigure";
import { ExerciseCard } from "./ExerciseCard";
import { GuidePlayer, type GuidePlayerHandle } from "./GuidePlayer";
import { VideoGuideCard } from "./VideoGuideCard";
import { VideoGuidePlayer, type VideoGuidePlayerHandle } from "./VideoGuidePlayer";

export type ExerciseLibraryHandle = {
  isGuideActive: () => boolean;
  hasPendingConfirm: () => boolean;
  closeActiveVideoGuide: () => boolean;
  applyVoiceDiscover: (opts: {
    category?: ExerciseCategory | null;
    activity?: Activity | null;
    query?: string | null;
  }) => VoiceActionResult;
  applyVoiceSelect: (opts: {
    category?: ExerciseCategory | null;
    activity?: Activity | null;
    position?: number | null;
    query?: string | null;
  }) => VoiceActionResult;
  applyVoiceConfirm: (decision: "yes" | "no", expected?: ConfirmationSnapshot | null) => VoiceActionResult;
  applyVoiceGuideAction: (action: ExerciseAction) => VoiceActionResult;
  clearPending: () => void;
};

type Props = {
  lang: Lang;
  t: Messages;
  home: () => void;
  onSelect: (exercise: ExerciseItem) => void;
  /** Imperative bridge for Kadam Saathi (safe across next/dynamic boundaries). */
  apiRef?: MutableRefObject<ExerciseLibraryHandle | null>;
  /** Optional Phase 6A requested activity hint (never auto-starts playback). */
  initialActivity?: Activity | null;
  onConsumeInitialActivity?: () => void;
  onGuideActiveChange?: (active: boolean) => void;
  onPendingConfirmChange?: (pending: boolean) => void;
  onConfirmSnapshotChange?: (snapshot: ConfirmationSnapshot | null) => void;
};

export function ExerciseLibrary({
  lang,
  t,
  home,
  onSelect,
  apiRef,
  initialActivity,
  onConsumeInitialActivity,
  onGuideActiveChange,
  onPendingConfirmChange,
  onConfirmSnapshotChange,
}: Props) {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [guideGroup, setGuideGroup] = useState<"all" | VideoGuideGroup>("all");
  const [activeGuide, setActiveGuide] = useState<GuideMove | null>(null);
  const [activeVideoGuide, setActiveVideoGuide] = useState<VideoGuide | null>(null);
  const [localReviewEnabled, setLocalReviewEnabled] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingExerciseConfirm | null>(null);
  const [matchList, setMatchList] = useState<ExerciseItem[] | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string>("");
  const lastOpenedGuideIdRef = useRef<string | null>(null);
  const nonceRef = useRef(0);
  const expireTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guideRef = useRef<GuidePlayerHandle | null>(null);
  const videoGuideRef = useRef<VideoGuidePlayerHandle | null>(null);
  const ex = t.exercise;
  const lt = getBundle(lang).learn;
  const s = getBundle(lang).rooted.voice.saathi;
  const d = designText(lang);
  const b45 = BATCH45_MESSAGES[lang];
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");

  // Detect strictly opt-in localhost development preview mode (returns false in production).
  useEffect(() => {
    let active = true;
    fetch("/api/dev/guide-media/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data: { enabled?: boolean }) => {
        if (active && data?.enabled === true) {
          setLocalReviewEnabled(true);
        }
      })
      .catch(() => {
        // Default mode stays clean without broken placeholders.
      });
    return () => {
      active = false;
    };
  }, []);

  const hasApprovedPublicAssets = VIDEO_GUIDES.some((g) => Boolean(g.approvedPublicBaseUrl));
  const showIllustratedGallery = localReviewEnabled || hasApprovedPublicAssets;
  const visibleVideoGuides = showIllustratedGallery
    ? filterVideoGuides(VIDEO_GUIDES, guideGroup, query, lang)
    : [];

  const matches = (title: string) => title.toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang));
  const visible = filterExercisesByCategory(EXERCISE_CATALOG, category).filter((item) =>
    matches(item.title[lang]) && (!level || level === item.difficulty),
  );
  // Provisional moves have no reviewed category or difficulty.
  const previews = level || category !== "all" ? [] : PROVISIONAL_GUIDES.filter((guide) => matches(guide.title[lang]));

  function clearPendingConfirm() {
    if (expireTimerRef.current !== null) {
      clearTimeout(expireTimerRef.current);
      expireTimerRef.current = null;
    }
    setPendingConfirm(null);
    onPendingConfirmChange?.(false);
    onConfirmSnapshotChange?.(null);
  }

  function requestConfirm(item: ExerciseItem) {
    clearPendingConfirm();
    const next = createExerciseConfirm(item, ++nonceRef.current, Date.now());
    setPendingConfirm(next);
    setMatchList(null);
    setVoiceNotice(s.exConfirmPrompt(item.title[lang]));
    onPendingConfirmChange?.(true);
    onConfirmSnapshotChange?.(toConfirmationSnapshot(next));
    expireTimerRef.current = setTimeout(() => {
      expireTimerRef.current = null;
      setPendingConfirm((current) => {
        if (!current || current.nonce !== next.nonce) return current;
        onPendingConfirmChange?.(false);
        onConfirmSnapshotChange?.(null);
        setVoiceNotice(s.exConfirmExpired);
        return null;
      });
    }, Math.max(0, next.expiresAt - Date.now()));
  }

  function openVideoGuide(guide: VideoGuide) {
    lastOpenedGuideIdRef.current = guide.id;
    clearPendingConfirm();
    setActiveVideoGuide(guide);
  }

  function closeVideoGuide() {
    setActiveVideoGuide(null);
    const returnId = lastOpenedGuideIdRef.current;
    if (returnId) {
      requestAnimationFrame(() => {
        document.getElementById(returnId)?.focus();
      });
    }
  }

  function clearFilters() {
    setCategory("all");
    setGuideGroup("all");
    setLevel("");
    setQuery("");
    setMatchList(null);
    setVoiceNotice("");
    clearPendingConfirm();
  }

  useEffect(() => {
    onGuideActiveChange?.(activeGuide !== null || activeVideoGuide !== null);
  }, [activeGuide, activeVideoGuide, onGuideActiveChange]);

  useEffect(() => {
    return () => {
      if (expireTimerRef.current !== null) clearTimeout(expireTimerRef.current);
      onGuideActiveChange?.(false);
      onPendingConfirmChange?.(false);
      onConfirmSnapshotChange?.(null);
    };
  }, [onGuideActiveChange, onPendingConfirmChange, onConfirmSnapshotChange]);

  // Apply Phase 6A requested activity hint gently as a filter (never auto-starts playback).
  useEffect(() => {
    if (!initialActivity) return;
    if (initialActivity === "yoga") {
      setCategory("beginner_yoga");
      setGuideGroup("yoga");
    } else if (initialActivity === "walk") {
      setCategory("guided_walking");
      setGuideGroup("exercise");
    }
    onConsumeInitialActivity?.();
  }, [initialActivity, onConsumeInitialActivity]);

  // Any filter/search/category change invalidates stale confirmations.
  useEffect(() => {
    clearPendingConfirm();
    setMatchList(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, guideGroup, level, query, lang]);

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      isGuideActive: () => activeGuide !== null || activeVideoGuide !== null,
      hasPendingConfirm: () => isConfirmationValid(pendingConfirm),
      closeActiveVideoGuide: () => {
        if (!activeVideoGuide) return false;
        closeVideoGuide();
        return true;
      },
      clearPending: () => {
        clearPendingConfirm();
        setMatchList(null);
      },
      applyVoiceDiscover(opts): VoiceActionResult {
        if (activeGuide || activeVideoGuide) return { ok: false, notice: s.exCmdUnavailable };
        clearPendingConfirm();
        setMatchList(null);
        if (showIllustratedGallery) {
          if (opts.category === "beginner_yoga" || opts.activity === "yoga") {
            setGuideGroup("yoga");
            setQuery("");
            return { ok: true };
          }
          if (opts.query) {
            const found = resolveDisplayedVideoGuide(VIDEO_GUIDES, {
              lang,
              query: opts.query,
            });
            if (found.kind === "unique") {
              openVideoGuide(found.guide);
              return { ok: true, notice: getVideoGuideDisplayName(found.guide, lang) };
            }
          }
        }
        if (opts.category) {
          setCategory(opts.category);
          setQuery("");
          setLevel("");
          const filtered = filterExercisesByCategory(EXERCISE_CATALOG, opts.category);
          if (filtered.length === 1) {
            setVoiceNotice(filtered[0].title[lang]);
            return { ok: true, notice: filtered[0].title[lang] };
          }
          return { ok: true };
        }
        const res = resolveDisplayedExercise(EXERCISE_CATALOG, {
          lang,
          activity: opts.activity,
          query: opts.query,
        });
        if (res.kind === "none") {
          setVoiceNotice(s.exNotFound);
          return { ok: false, notice: s.exNotFound, ack: "exercise_not_found" };
        }
        if (res.kind === "unique") {
          setCategory(res.item.category);
          setQuery("");
          setLevel("");
          requestConfirm(res.item);
          return { ok: true, notice: s.exConfirmPrompt(res.item.title[lang]), ack: "confirm_start" };
        }
        setMatchList(res.items);
        setVoiceNotice(s.exMultipleMatch);
        return { ok: true, notice: s.exMultipleMatch };
      },
      applyVoiceSelect(opts): VoiceActionResult {
        if (activeGuide || activeVideoGuide) return { ok: false, notice: s.exCmdUnavailable };
        // Match strictly against the actual displayed card order when illustrated gallery is active.
        if (showIllustratedGallery && visibleVideoGuides.length > 0 && (!matchList || matchList.length === 0)) {
          const vgRes = resolveDisplayedVideoGuide(visibleVideoGuides, {
            lang,
            position: opts.position,
            query: opts.query,
          });
          if (vgRes.kind === "unique") {
            openVideoGuide(vgRes.guide);
            return { ok: true, notice: getVideoGuideDisplayName(vgRes.guide, lang) };
          }
          if (vgRes.kind === "none" && opts.position !== undefined && opts.position !== null) {
            setVoiceNotice(s.exNotFound);
            return { ok: false, notice: s.exNotFound, ack: "exercise_not_found" };
          }
        }
        const pool = matchList && matchList.length > 0 ? matchList : visible;
        const res = resolveDisplayedExercise(pool, {
          lang,
          category: opts.category,
          activity: opts.activity,
          position: opts.position,
          query: opts.query,
        });
        if (res.kind === "none") {
          clearPendingConfirm();
          setVoiceNotice(s.exNotFound);
          return { ok: false, notice: s.exNotFound, ack: "exercise_not_found" };
        }
        if (res.kind === "multiple") {
          clearPendingConfirm();
          setMatchList(res.items);
          setVoiceNotice(s.exMultipleMatch);
          return { ok: true, notice: s.exMultipleMatch };
        }
        requestConfirm(res.item);
        return { ok: true, notice: s.exConfirmPrompt(res.item.title[lang]), ack: "confirm_start" };
      },
      applyVoiceConfirm(decision, expected): VoiceActionResult {
        if (expected !== undefined) {
          if (!doesConfirmationSnapshotMatch(pendingConfirm, expected)) {
            setVoiceNotice(s.exConfirmExpired);
            return { ok: false, notice: s.exConfirmExpired, ack: "select_exercise_first" };
          }
        } else if (!isConfirmationValid(pendingConfirm)) {
          clearPendingConfirm();
          setVoiceNotice(s.exConfirmExpired);
          return { ok: false, notice: s.exConfirmExpired, ack: "select_exercise_first" };
        }
        if (decision === "no") {
          clearPendingConfirm();
          setVoiceNotice("");
          return { ok: true };
        }
        const chosen = pendingConfirm.exercise;
        clearPendingConfirm();
        setVoiceNotice("");
        onSelect(chosen);
        return { ok: true, silent: true };
      },
      applyVoiceGuideAction(action): VoiceActionResult {
        if (activeVideoGuide && videoGuideRef.current) {
          return videoGuideRef.current.executeVoiceAction(action);
        }
        if (!activeGuide || !guideRef.current) {
          return { ok: false, notice: s.exNoActive, ack: "select_exercise_first" };
        }
        return guideRef.current.executeVoiceAction(action);
      },
    };
    return () => {
      apiRef.current = null;
    };
  });

  if (activeVideoGuide) {
    const posterUrl = getGuideMediaUrl(activeVideoGuide, "poster.jpg", localReviewEnabled);
    const enUrl = getGuideMediaUrl(activeVideoGuide, "en.mp4", localReviewEnabled);
    const hiUrl = getGuideMediaUrl(activeVideoGuide, "hi.mp4", localReviewEnabled);
    const knUrl = getGuideMediaUrl(activeVideoGuide, "kn.mp4", localReviewEnabled);
    return (
      <VideoGuidePlayer
        ref={videoGuideRef}
        guide={activeVideoGuide}
        uiLang={lang}
        safetyText={t.safety}
        posterUrl={posterUrl}
        mediaUrls={
          enUrl || hiUrl || knUrl
            ? {
                ...(enUrl ? { en: enUrl } : {}),
                ...(hiUrl ? { hi: hiUrl } : {}),
                ...(knUrl ? { kn: knUrl } : {}),
              }
            : undefined
        }
        onBack={closeVideoGuide}
      />
    );
  }

  if (activeGuide) {
    return <GuidePlayer ref={guideRef} move={activeGuide} lang={lang} onExit={() => setActiveGuide(null)} />;
  }

  const secondarySessionsBlock = (
    <>
      {previews.length > 0 && (
        <section data-guided-moves aria-labelledby="provisional-guides-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-muted">
            <h2 id="provisional-guides-heading">{lt.sectionTitle}</h2>
            <span role="status">{d.exerciseCount(previews.length)}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {previews.map((guide) => {
              const index = PROVISIONAL_GUIDES.indexOf(guide);
              return (
                <article key={guide.id} className={panel + " overflow-hidden"}>
                  {guide.reviewStatus === "demo" ? <GuideFrame lang={lang} variant={index} step={index % 3} /> : <GuideFigure slug={guide.slug} />}
                  <div className="p-4">
                    <span className="rounded-full bg-paper px-2.5 py-1 text-sm font-semibold text-green">{guide.posture === "seated" ? lt.postureSeated : lt.postureStandingChair}</span>
                    <h3 id={guide.id} className="mt-2 font-display text-2xl font-semibold">{guide.title[lang]}</h3>
                    {guide.reviewStatus === "approved" ? <p>{guide.summary[lang]}</p> : <p className="mt-2 text-sm text-muted">{lt.awaitingBadge}</p>}
                    <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-green hover:underline" aria-describedby={guide.id} onClick={() => setActiveGuide(guide)}>
                      {lt.openBtn}<Icon name="arrow" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <aside className="mt-4 rounded-2xl bg-[#f8eee0] p-4">
            <h2 className="font-display text-xl font-semibold">{getBundle(lang).rooted.learn}</h2>
            <p role="note" className="mt-1 text-sm text-muted"><strong>{lt.awaitingBadge}</strong> · {lt.sectionHint}</p>
          </aside>
        </section>
      )}
      <h2 className="font-display text-2xl font-semibold">{ex.title}</h2>
      <p className="rounded-xl bg-[#f8eee0] p-4 text-sm text-muted" role="note">{ex.demoBanner}</p>
      <div className="category-chips flex flex-wrap gap-2" role="group" aria-label={ex.title}>
        <button
          type="button"
          className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-green aria-pressed:bg-green aria-pressed:text-white"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
        >
          {ex.allCategories}
        </button>
        {EXERCISE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-green aria-pressed:bg-green aria-pressed:text-white"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {ex.categories[cat]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className={panel + " p-5"}>
          <p className="mb-3 text-muted" role="status">
            {previews.length ? ex.emptyCategory : d.noMatches}
          </p>
          <button className={secondary} onClick={clearFilters}>
            {d.clearFilters}
          </button>
        </div>
      ) : (
        <div className="exercise-list grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-section="demo-catalog">
          {visible.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} lang={lang} t={t} onStart={onSelect} />
          ))}
        </div>
      )}
    </>
  );

  return (
    <main className="design mx-auto grid max-w-[1040px] gap-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <Heading className="font-display text-4xl font-semibold tracking-[-.035em] sm:text-5xl">{t.navExercise}</Heading>
        <BackToToday home={home} lang={lang} />
      </div>

      <div className={panel + " grid gap-3 p-4 md:grid-cols-[1.5fr_auto]"}>
        <label className="grid gap-1 text-sm font-bold">
          {d.searchExercises}
          <input className={field} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {showIllustratedGallery ? (
          <div className="flex flex-wrap items-end gap-2" role="group" aria-label={d.category}>
            {(
              [
                { id: "all", label: b45.filterAll },
                { id: "yoga", label: b45.filterYoga },
                { id: "exercise", label: b45.filterExercise },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={guideGroup === item.id}
                onClick={() => setGuideGroup(item.id)}
                className="min-h-11 rounded-xl border-2 border-green bg-white px-4 text-sm font-bold text-green aria-pressed:bg-green aria-pressed:text-white"
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-bold">
              {d.category}
              <select className={field} value={category} onChange={(e) => setCategory(e.target.value as ExerciseCategory | "all")}>
                <option value="all">{d.allCategories}</option>
                {EXERCISE_CATEGORIES.map((cat) => <option key={cat} value={cat}>{ex.categories[cat]}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {d.difficulty}
              <select className={field} value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">{d.allLevels}</option>
                <option value="easy">{ex.difficulty.easy}</option>
                <option value="gentle">{ex.difficulty.gentle}</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {voiceNotice && !pendingConfirm && (
        <p className="rounded-xl bg-[#edf3e3] p-4 text-sm font-bold text-green" role="status" aria-live="polite">
          {voiceNotice}
        </p>
      )}
      {pendingConfirm && isConfirmationValid(pendingConfirm) && (
        <section className={panel + " border-green bg-[#edf3e3] p-5"} role="region" aria-label={s.exConfirmTitle} data-exercise-confirm>
          <h2 className="font-display text-2xl font-semibold">{s.exConfirmTitle}</h2>
          <p className="mt-1 text-base font-bold">{s.exConfirmPrompt(pendingConfirm.exercise.title[lang])}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={primary}
              onClick={() => {
                if (!isConfirmationValid(pendingConfirm)) {
                  clearPendingConfirm();
                  setVoiceNotice(s.exConfirmExpired);
                  return;
                }
                const chosen = pendingConfirm.exercise;
                clearPendingConfirm();
                setVoiceNotice("");
                onSelect(chosen);
              }}
            >
              {s.exConfirmYes}
            </button>
            <button type="button" className={secondary} onClick={() => { clearPendingConfirm(); setVoiceNotice(""); }}>
              {s.exConfirmNo}
            </button>
          </div>
        </section>
      )}
      {matchList && matchList.length > 0 && (
        <section className={panel + " p-4"} aria-label={s.exMultipleMatch} data-exercise-matches>
          <p className="mb-3 font-bold text-green">{s.exMultipleMatch}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {matchList.map((item) => (
              <button
                key={item.id}
                type="button"
                className={secondary + " justify-start text-left"}
                onClick={() => requestConfirm(item)}
              >
                {item.title[lang]}
              </button>
            ))}
          </div>
        </section>
      )}

      {showIllustratedGallery ? (
        <>
          <section aria-label={t.navExercise} data-illustrated-guides className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center rounded-full bg-[#fff3cf] px-3 py-1 text-xs font-bold text-[#6e5200]">
                {b45.previewBadge}
              </span>
              <span className="font-semibold text-muted" role="status">
                {b45.guideCount(visibleVideoGuides.length)}
              </span>
            </div>

            {visibleVideoGuides.length === 0 ? (
              <div className={panel + " p-5"}>
                <p className="mb-3 text-muted" role="status">{b45.noVideoMatches}</p>
                <button type="button" className={secondary} onClick={clearFilters}>{d.clearFilters}</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" data-guide-grid>
                {visibleVideoGuides.map((guide) => (
                  <VideoGuideCard
                    key={guide.id}
                    guide={guide}
                    uiLang={lang}
                    posterUrl={getGuideMediaUrl(guide, "poster.jpg", localReviewEnabled)}
                    onOpen={openVideoGuide}
                  />
                ))}
              </div>
            )}
          </section>

          <details className={panel + " mt-4 grid gap-4 p-4"} data-secondary-demo-sessions>
            <summary className="cursor-pointer font-display text-lg font-semibold text-ink">
              {b45.secondaryPracticeHeading}
            </summary>
            <div className="mt-4 grid gap-4">{secondarySessionsBlock}</div>
          </details>
        </>
      ) : (
        <>
          <p
            role="note"
            data-default-preview-notice
            className="rounded-xl border border-[#f0d88b] bg-[#fffaf0] p-3 text-sm font-medium text-[#6e5200]"
          >
            {b45.defaultPreviewNotice}
          </p>
          {secondarySessionsBlock}
        </>
      )}
    </main>
  );
}
