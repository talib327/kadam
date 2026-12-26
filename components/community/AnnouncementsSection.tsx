"use client";

import { useEffect, useRef, useState } from "react";
import {
  defaultMockAnnouncementRepository,
  type MockAnnouncementRepository,
} from "@/lib/announcements/mockRepository";
import {
  canCreateAnnouncement,
  canReadAnnouncements,
  createAnnouncementWithTranslation,
  InMemoryQuotaStore,
  resolveAnnouncementDisplay,
} from "@/lib/announcements/service";
import {
  defaultMockAnnouncementTranslator,
} from "@/lib/announcements/translator";
import {
  ANNOUNCEMENT_MAX_CHARS,
  type Announcement,
  type AnnouncementTranslator,
  type MembershipRole,
} from "@/lib/announcements/types";
import type { Lang } from "@/lib/types";
import { languageNames } from "@/messages";
import { rooted } from "@/messages/rooted";

type Props = {
  groupId: string;
  role: MembershipRole;
  actorId: string;
  actorName: string;
  lang: Lang;
  repository?: MockAnnouncementRepository;
  translator?: AnnouncementTranslator;
};

const localDemoQuota = new InMemoryQuotaStore();

export function AnnouncementsSection({
  groupId,
  role,
  actorId,
  actorName,
  lang,
  repository = defaultMockAnnouncementRepository,
  translator = defaultMockAnnouncementTranslator,
}: Props) {
  const a = rooted[lang].announcements;
  const [items, setItems] = useState<Announcement[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sourceLang, setSourceLang] = useState<Lang>(lang);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({});
  const submitLockRef = useRef(false);

  const canRead = canReadAnnouncements(role);
  const canCreate = canCreateAnnouncement(role);

  useEffect(() => {
    setSourceLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!canRead) {
      setItems([]);
      return;
    }
    setItems(repository.listForGroup(groupId));
  }, [groupId, canRead, repository]);

  function openComposer() {
    setDraft("");
    setSourceLang(lang);
    setError("");
    setComposerOpen(true);
  }

  function closeComposer() {
    setComposerOpen(false);
    setDraft("");
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setError(a.errEmpty);
      return;
    }
    if (trimmed.length > ANNOUNCEMENT_MAX_CHARS) {
      setError(a.errTooLong(ANNOUNCEMENT_MAX_CHARS));
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const result = await createAnnouncementWithTranslation({
        input: {
          groupId,
          originalText: trimmed,
          sourceLanguage: sourceLang,
        },
        actor: { id: actorId, name: actorName, role },
        translator,
        quotaStore: localDemoQuota,
        existingInGroup: items,
        isDemo: true,
      });

      if (!result.ok) {
        if (result.error === "empty_text") setError(a.errEmpty);
        else if (result.error === "too_long") setError(a.errTooLong(ANNOUNCEMENT_MAX_CHARS));
        else if (result.error === "duplicate") setError(a.errDuplicate);
        else if (result.error === "quota_exceeded") setError(a.errQuota);
        else if (result.error === "forbidden") setError(a.errForbidden);
        else setError(a.errEmpty);
        return;
      }

      repository.add(result.announcement);
      setItems(repository.listForGroup(groupId));
      closeComposer();
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  function toggleOriginal(id: string) {
    setShowOriginalMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function formatTimestamp(iso: string): string {
    try {
      return new Date(iso).toLocaleString(`${lang}-IN`, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      });
    } catch {
      return iso;
    }
  }

  return (
    <section className="announcements-box" aria-labelledby="announcements-heading">
      <div className="announcements-header">
        <div className="announcements-title-row">
          <h2 id="announcements-heading">{a.title}</h2>
          <span className="demo-badge">{a.demoBadge}</span>
        </div>
        {canCreate && !composerOpen && (
          <button type="button" className="primary" onClick={openComposer}>
            {a.newBtn}
          </button>
        )}
      </div>

      <p className="dev-voice-note">{a.demoNote}</p>

      {!canRead ? (
        <p className="note" role="note">
          {role === "pending" ? a.pendingNotice : a.membersOnly}
        </p>
      ) : (
        <>
          {canCreate && composerOpen && (
            <form className="paper announcement-composer" onSubmit={handleSubmit} noValidate>
              <h3>{a.composerTitle}</h3>
              <label htmlFor="announcement-text">{a.messageLabel}</label>
              <textarea
                id="announcement-text"
                maxLength={ANNOUNCEMENT_MAX_CHARS + 20}
                placeholder={a.messagePlaceholder}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError("");
                }}
              />
              <div className="announcement-composer-meta">
                <label>
                  {a.sourceLangLabel}{" "}
                  <select
                    value={sourceLang}
                    onChange={(e) => setSourceLang(e.target.value as Lang)}
                  >
                    {(["hi", "kn", "en"] as const).map((code) => (
                      <option key={code} value={code}>
                        {languageNames[code]}
                      </option>
                    ))}
                  </select>
                </label>
                <span aria-live="polite">
                  {a.charCount(draft.trim().length, ANNOUNCEMENT_MAX_CHARS)}
                </span>
              </div>
              {error && (
                <p className="error" role="status">
                  {error}
                </p>
              )}
              <div className="announcement-composer-actions">
                <button
                  type="submit"
                  className="primary"
                  disabled={submitting || !draft.trim() || draft.trim().length > ANNOUNCEMENT_MAX_CHARS}
                >
                  {submitting ? a.posting : a.postBtn}
                </button>
                <button type="button" className="quiet" onClick={closeComposer}>
                  {a.cancelBtn}
                </button>
              </div>
            </form>
          )}

          {items.length === 0 ? (
            <p className="note">{a.empty}</p>
          ) : (
            <div className="announcement-list">
              {items.map((item) => {
                const preferOriginal = Boolean(showOriginalMap[item.id]);
                const view = resolveAnnouncementDisplay(item, lang, preferOriginal);
                return (
                  <article key={item.id} className="paper announcement-card">
                    <div className="announcement-meta">
                      <strong>{a.postedBy(item.authorName)}</strong>
                      <time dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time>
                    </div>
                    <p className="announcement-text">{view.text}</p>
                    <div className="announcement-footer">
                      {view.showingTranslation && (
                        <span className="demo-badge">{a.translatedBadge}</span>
                      )}
                      {view.hasTranslationForViewer && (
                        <button
                          type="button"
                          className="quiet"
                          onClick={() => toggleOriginal(item.id)}
                        >
                          {preferOriginal ? a.viewTranslation : a.viewOriginal}
                        </button>
                      )}
                      {view.translationUnavailableForViewer && (
                        <span className="dev-voice-note">{a.translationUnavailable}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
