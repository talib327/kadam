"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, Mic, RotateCcw, Send, Square, Trash2, Volume2 } from "lucide-react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import type { AsyncCommunityConnectRepository } from "@/lib/community/asyncConnectAdapter";
import type { CommunityConnectRepository } from "@/lib/community/connectRepository";
import {
  CONNECT_MAX_MESSAGE_CHARS,
  CONNECT_PAGE_SIZE,
  type ConnectMember,
  type ConnectMessage,
  type ConnectProfile,
} from "@/lib/community/connectTypes";
import { requestDictateDraft } from "@/lib/community/dictateClient";
import {
  defaultMockMessageTranslator,
  translateMessageOnDemand,
  type MessageTranslator,
} from "@/lib/community/messageTranslation";
import { requestMessageReadAloud } from "@/lib/community/readAloudClient";
import { formatTimeIST } from "@/lib/i18n/formatting";
import { todayInIndia, addDays } from "@/lib/streak";
import type { Lang } from "@/lib/types";
import type { ConnectMessages } from "@/messages/connect";
import { CONNECT_STATUS_MESSAGES } from "@/messages/connectStatus";

type Props = {
  groupId: string;
  actor: ConnectProfile;
  myRole: ConnectMember["role"];
  lang: Lang;
  asyncRepository: AsyncCommunityConnectRepository;
  legacyRepository?: CommunityConnectRepository;
  translator?: MessageTranslator;
  cm: ConnectMessages;
  dictateSignal?: number;
  readLatestSignal?: number;
  stopReadingSignal?: number;
};

function dateKeyIST(iso: string): string {
  return todayInIndia(new Date(iso));
}

function makeClientMsgId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-" + String(Date.now()).padStart(12, "0").slice(-12);
}

export function GroupDiscussion({
  groupId,
  actor,
  myRole,
  lang,
  asyncRepository,
  legacyRepository,
  translator = defaultMockMessageTranslator,
  cm,
  dictateSignal = 0,
  readLatestSignal = 0,
  stopReadingSignal = 0,
}: Props) {
  const sm = CONNECT_STATUS_MESSAGES[lang];
  const isConnectedMode = !asyncRepository.isLocalDemo;

  const [messages, setMessages] = useState<ConnectMessage[]>([]);
  const [limit, setLimit] = useState(CONNECT_PAGE_SIZE);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failedDraft, setFailedDraft] = useState<{ text: string; clientMsgId: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({});
  const [unavailableMap, setUnavailableMap] = useState<Record<string, boolean>>({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [newMessageCount, setNewMessageCount] = useState(0);
  const [dictating, setDictating] = useState(false);
  const [readingMsgId, setReadingMsgId] = useState<string | null>(null);
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const [transPref, setTransPref] = useState(() =>
    legacyRepository ? legacyRepository.getTranslationPreference() : { enabled: false, disclosureAccepted: false },
  );

  const reqTokenRef = useRef(0);
  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const audioOwnerRef = useRef<symbol>(Symbol("connect-read-aloud"));
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dictateAbortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isAdmin = myRole === "owner" || myRole === "admin";
  const today = todayInIndia(new Date());
  const yesterday = addDays(today, -1);

  async function loadMessages(nextLimit = limit) {
    const token = ++reqTokenRef.current;
    const res = await asyncRepository.listMessages(groupId, actor, { limit: nextLimit });
    if (token !== reqTokenRef.current) return;
    setLoading(false);
    if (res.ok) {
      setMessages(res.data.messages);
      setHasMore(res.data.hasMore);
      setLoadError("");
    } else {
      setLoadError(res.error === "forbidden" ? sm.errorForbidden : sm.noteOffline);
      if (res.error === "forbidden" || res.error === "unauthorized") {
        setMessages([]);
        setHasMore(false);
      }
    }
  }

  function stopReadAloud() {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setReadingMsgId(null);
  }

  function stopDictate() {
    dictateAbortRef.current?.abort();
    dictateAbortRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setDictating(false);
  }

  useEffect(() => {
    const unregister = registerAudioStopper(audioOwnerRef.current, () => {
      stopReadAloud();
    });
    return () => {
      unregister();
      stopReadAloud();
      stopDictate();
    };
  }, []);

  useEffect(() => {
    setTransPref(
      legacyRepository ? legacyRepository.getTranslationPreference() : { enabled: false, disclosureAccepted: false },
    );
    setLoading(true);
    setLimit(CONNECT_PAGE_SIZE);
    setNewMessageCount(0);
    setFailedDraft(null);
    void loadMessages(CONNECT_PAGE_SIZE);

    return asyncRepository.subscribeGroup(
      groupId,
      (event) => {
        if (event.groupId && event.groupId !== groupId) return;
        void loadMessages();
        if (event.type === "message_added" && event.message.senderId !== actor.id) {
          setNewMessageCount((c) => c + 1);
        }
      },
      () => {
        void loadMessages();
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, actor.id, asyncRepository]);

  // Auto-translate ONLY visible non-deleted messages when user opted in & accepted disclosure.
  useEffect(() => {
    if (!transPref.enabled || !transPref.disclosureAccepted) return;
    let cancelled = false;
    for (const msg of messages) {
      if (msg.deletedAt || msg.sourceLang === lang || msg.translations[lang]) continue;
      if (unavailableMap[msg.id] || translatingIds[msg.id]) continue;
      void runTranslate(msg, () => cancelled);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, lang, transPref.enabled, transPref.disclosureAccepted]);

  useEffect(() => {
    if (dictateSignal > 0) void handleDictateToggle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictateSignal]);

  useEffect(() => {
    if (readLatestSignal > 0) {
      const latest = [...messages].reverse().find((m) => !m.deletedAt);
      if (latest) void handleReadAloud(latest);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readLatestSignal]);

  useEffect(() => {
    if (stopReadingSignal > 0) stopReadAloud();
  }, [stopReadingSignal]);

  async function runTranslate(msg: ConnectMessage, isCancelled?: () => boolean) {
    setTranslatingIds((p) => ({ ...p, [msg.id]: true }));
    if (isConnectedMode) {
      // Connected mode ALWAYS uses server-authenticated translation route (never mock translator!).
      try {
        const res = await fetch("/api/community/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ groupId, messageId: msg.id, targetLang: lang }),
          cache: "no-store",
        });
        if (isCancelled?.()) return;
        setTranslatingIds((p) => {
          const next = { ...p };
          delete next[msg.id];
          return next;
        });
        if (!res.ok) {
          setUnavailableMap((p) => ({ ...p, [msg.id]: true }));
          return;
        }
        const data = (await res.json()) as {
          translatedText: string;
          model: "mayura:v1" | "sarvam-translate:v1";
          isPivot: boolean;
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? {
                  ...m,
                  translations: {
                    ...m.translations,
                    [lang]: {
                      messageId: msg.id,
                      targetLang: lang,
                      translatedText: data.translatedText,
                      providerModel: data.model,
                      isPivot: Boolean(data.isPivot),
                      createdAt: new Date().toISOString(),
                    },
                  },
                }
              : m,
          ),
        );
      } catch {
        if (isCancelled?.()) return;
        setTranslatingIds((p) => {
          const next = { ...p };
          delete next[msg.id];
          return next;
        });
        setUnavailableMap((p) => ({ ...p, [msg.id]: true }));
      }
      return;
    }

    const res = await translateMessageOnDemand({
      message: msg,
      targetLang: lang,
      translator,
      allowPivot: false,
    });
    if (isCancelled?.()) return;
    setTranslatingIds((p) => {
      const next = { ...p };
      delete next[msg.id];
      return next;
    });
    if (res.ok) {
      legacyRepository?.saveTranslation(groupId, msg.id, res.translation, actor);
      await loadMessages();
      setUnavailableMap((p) => {
        const next = { ...p };
        delete next[msg.id];
        return next;
      });
    } else if (res.reason !== "same_language") {
      setUnavailableMap((p) => ({ ...p, [msg.id]: true }));
    }
  }

  async function handleSend(retry?: { text: string; clientMsgId: string; sourceLang?: Lang }) {
    const text = retry ? retry.text : draft.trim();
    if (!text || sending) return;
    const clientMsgId = retry?.clientMsgId ?? makeClientMsgId();
    setSending(true);
    setNotice("");
    const res = await asyncRepository.sendMessage(
      groupId,
      text,
      retry?.sourceLang ?? lang,
      actor,
      { clientMsgId },
    );
    setSending(false);
    if (!res.ok) {
      setFailedDraft({ text, clientMsgId });
      setNotice(res.error === "forbidden" ? sm.errorForbidden : sm.errorSendFailed);
      return;
    }
    if (!retry) setDraft("");
    setFailedDraft(null);
    await loadMessages();
    setNewMessageCount(0);
    listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  async function handleDictateToggle() {
    if (dictating) {
      stopDictate();
      return;
    }
    stopAllAppAudio(audioOwnerRef.current);
    setNotice("");
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setNotice(cm.dictateUnavailable);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      const controller = new AbortController();
      dictateAbortRef.current = controller;
      setDictating(true);
      recorder.ondataavailable = (e) => {
        if (e.data?.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type: mime });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setDictating(false);
        if (!blob.size || controller.signal.aborted) return;
        const result = await requestDictateDraft({
          audio: blob,
          lang,
          groupId,
          signal: controller.signal,
        });
        if (!result.ok) {
          setNotice(cm.dictateUnavailable);
          return;
        }
        setDraft((prev) =>
          (prev.trim() ? `${prev.trim()} ${result.draftText}` : result.draftText).slice(
            0,
            CONNECT_MAX_MESSAGE_CHARS,
          ),
        );
        setNotice(cm.dictateDraftReady);
        inputRef.current?.focus();
      };
      recorder.start();
    } catch {
      stopDictate();
      setNotice(cm.dictateUnavailable);
    }
  }

  async function handleReadAloud(msg: ConnectMessage) {
    if (readingMsgId === msg.id) {
      stopReadAloud();
      return;
    }
    stopAllAppAudio(audioOwnerRef.current);
    stopDictate();
    stopReadAloud();
    setNotice("");
    const preferOriginal = Boolean(showOriginalMap[msg.id]);
    const hasTranslation = msg.sourceLang !== lang && Boolean(msg.translations[lang]);
    const mode = hasTranslation && !preferOriginal ? "translated" : "original";
    const controller = new AbortController();
    abortRef.current = controller;
    setReadingMsgId(msg.id);

    const res = await requestMessageReadAloud({
      groupId,
      messageId: msg.id,
      mode,
      lang,
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    if (!res.ok) {
      setReadingMsgId(null);
      setNotice(cm.readAloudUnavailable);
      return;
    }
    if (typeof Audio === "undefined") {
      setReadingMsgId(null);
      return;
    }
    const url = URL.createObjectURL(res.blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioElRef.current = audio;
    audio.onended = () => stopReadAloud();
    audio.onerror = () => {
      stopReadAloud();
      setNotice(cm.readAloudUnavailable);
    };
    try {
      await audio.play();
    } catch {
      stopReadAloud();
      setNotice(cm.readAloudUnavailable);
    }
  }

  function handleAutoTranslateClick() {
    if (transPref.enabled) {
      const next = legacyRepository
        ? legacyRepository.setTranslationPreference(false, transPref.disclosureAccepted)
        : { enabled: false, disclosureAccepted: transPref.disclosureAccepted };
      setTransPref(next);
      return;
    }
    if (!transPref.disclosureAccepted) {
      setDisclosureOpen(true);
      return;
    }
    const next = legacyRepository
      ? legacyRepository.setTranslationPreference(true, true)
      : { enabled: true, disclosureAccepted: true };
    setTransPref(next);
  }

  function acceptDisclosure() {
    const next = legacyRepository
      ? legacyRepository.setTranslationPreference(true, true)
      : { enabled: true, disclosureAccepted: true };
    setTransPref(next);
    setDisclosureOpen(false);
  }

  function dateSeparatorLabel(iso: string): string {
    const d = dateKeyIST(iso);
    if (d === today) return cm.todayLabel;
    if (d === yesterday) return cm.yesterdayLabel;
    return d;
  }

  let lastDate = "";

  return (
    <section className="grid gap-3" aria-label={cm.tabDiscussion}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-[#f8fbf5] p-3">
        <p className="text-xs text-muted">{cm.privateNotice}</p>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={transPref.enabled}
            onChange={handleAutoTranslateClick}
            className="h-5 w-5 accent-[#14532d]"
          />
          <span>{cm.autoTranslateLabel}</span>
        </label>
      </div>

      {disclosureOpen && (
        <div role="dialog" aria-modal="false" aria-label={cm.disclosureTitle} className="rounded-2xl border border-[#e0b84b] bg-[#fffaf0] p-4">
          <h3 className="text-base font-bold text-ink">{cm.disclosureTitle}</h3>
          <p className="mt-1 text-sm text-ink">{cm.disclosureBody}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-xl bg-green px-4 text-sm font-bold text-white" onClick={acceptDisclosure}>
              {cm.disclosureAcceptBtn}
            </button>
            <button type="button" className="min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink" onClick={() => setDisclosureOpen(false)}>
              {cm.cancelBtn}
            </button>
          </div>
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c9564e] bg-[#fff5f5] p-3 text-sm text-[#9b2c25]">
          <span>{loadError}</span>
          <button
            type="button"
            className="min-h-10 rounded-lg border border-[#c9564e] bg-white px-3 text-xs font-bold text-[#9b2c25]"
            onClick={() => {
              setLoading(true);
              void loadMessages();
            }}
          >
            {sm.retryBtn}
          </button>
        </div>
      )}

      {hasMore && (
        <button
          type="button"
          className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-green"
          onClick={() => {
            const next = limit + CONNECT_PAGE_SIZE;
            setLimit(next);
            void loadMessages(next);
          }}
        >
          {cm.loadEarlierBtn}
        </button>
      )}

      {newMessageCount > 0 && (
        <button
          type="button"
          className="min-h-11 rounded-full bg-green px-4 text-sm font-bold text-white shadow-sm"
          onClick={() => {
            setNewMessageCount(0);
            listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
          }}
        >
          {cm.newMessagesBtn(newMessageCount)}
        </button>
      )}

      {loading ? (
        <p className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted" role="status">
          {sm.loadingText}
        </p>
      ) : messages.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
          {cm.emptyMessages}
        </p>
      ) : (
        <div className="grid gap-2.5" role="log" aria-live="polite">
          {messages.map((msg) => {
            const dKey = dateKeyIST(msg.createdAt);
            const showDate = dKey !== lastDate;
            lastDate = dKey;
            const isMine = msg.senderId === actor.id;
            const translation = msg.sourceLang !== lang ? msg.translations[lang] : undefined;
            const preferOriginal = Boolean(showOriginalMap[msg.id]);
            const showingTranslation = Boolean(translation && !preferOriginal && !msg.deletedAt);
            const displayText = msg.deletedAt
              ? cm.deletedLabel
              : showingTranslation
                ? translation!.translatedText
                : msg.originalText;
            const canDelete = !msg.deletedAt && (isMine || isAdmin);
            const isReading = readingMsgId === msg.id;

            return (
              <div key={msg.id} className="grid gap-1.5">
                {showDate && (
                  <p className="mx-auto rounded-full bg-[#eef2eb] px-3 py-0.5 text-xs font-semibold text-muted">
                    {dateSeparatorLabel(msg.createdAt)}
                  </p>
                )}
                <article
                  className={`grid gap-1.5 rounded-2xl border p-3.5 ${
                    isMine
                      ? "ml-4 border-[#b9d4bd] bg-[#eff7f0]"
                      : "mr-4 border-line bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <strong className="text-ink">{msg.senderName}</strong>
                    <time dateTime={msg.createdAt}>{formatTimeIST(new Date(msg.createdAt).getTime(), lang)}</time>
                  </div>

                  <p className={`text-base leading-relaxed break-words ${msg.deletedAt ? "italic text-muted" : "text-ink"}`}>
                    {displayText}
                  </p>

                  {!msg.deletedAt && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {showingTranslation && (
                        <span className="rounded-full bg-[#fff3cf] px-2 py-0.5 text-xs font-bold text-[#6e5200]">
                          {cm.translatedBadge}
                        </span>
                      )}
                      {showingTranslation && (
                        <span className="text-xs text-muted">{cm.machineNote}</span>
                      )}
                      {msg.sourceLang !== lang && translation && (
                        <button
                          type="button"
                          className="min-h-10 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-green"
                          onClick={() =>
                            setShowOriginalMap((p) => ({ ...p, [msg.id]: !p[msg.id] }))
                          }
                        >
                          {preferOriginal ? cm.viewTranslationBtn : cm.viewOriginalBtn}
                        </button>
                      )}
                      {msg.sourceLang !== lang && !translation && !unavailableMap[msg.id] && (
                        <button
                          type="button"
                          disabled={Boolean(translatingIds[msg.id])}
                          className="min-h-10 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-green"
                          onClick={() => {
                            void runTranslate(msg);
                          }}
                        >
                          {cm.translateBtn}
                        </button>
                      )}
                      {unavailableMap[msg.id] && (
                        <span className="text-xs text-muted">{cm.translationUnavailable}</span>
                      )}

                      <button
                        type="button"
                        className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink"
                        aria-pressed={isReading}
                        onClick={() => {
                          void handleReadAloud(msg);
                        }}
                      >
                        {isReading ? <Square size={14} aria-hidden /> : <Volume2 size={14} aria-hidden />}
                        <span>{isReading ? cm.stopReadingBtn : cm.readAloudBtn}</span>
                      </button>

                      {msg.deliveryState === "failed" && (
                        <button
                          type="button"
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#c9564e] bg-white px-2.5 text-xs font-bold text-[#9b2c25]"
                          onClick={() => {
                            void handleSend({
                              text: msg.originalText,
                              clientMsgId: msg.clientMsgId,
                              sourceLang: msg.sourceLang,
                            });
                          }}
                        >
                          <RotateCcw size={14} aria-hidden />
                          <span>{cm.retryBtn}</span>
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          aria-label={cm.deleteBtn}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-muted"
                          onClick={() => {
                            void asyncRepository.deleteMessage(groupId, msg.id, actor).then((res) => {
                              if (!res.ok) setNotice(sm.errorActionFailed);
                              else void loadMessages();
                            });
                          }}
                        >
                          <Trash2 size={14} aria-hidden />
                          <span>{cm.deleteBtn}</span>
                        </button>
                      )}

                      {!isMine && (
                        <button
                          type="button"
                          aria-label={cm.reportBtn}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-muted"
                          onClick={() => {
                            setReportingId(reportingId === msg.id ? null : msg.id);
                            setReportReason("");
                          }}
                        >
                          <Flag size={14} aria-hidden />
                          <span>{cm.reportBtn}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {reportingId === msg.id && (
                    <div className="mt-1 flex flex-wrap gap-2">
                      <input
                        type="text"
                        maxLength={200}
                        placeholder={cm.reportPlaceholder}
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="min-h-11 flex-1 rounded-xl border border-line bg-white px-3 text-sm text-ink"
                      />
                      <button
                        type="button"
                        className="min-h-11 rounded-xl bg-green px-3 text-sm font-bold text-white"
                        onClick={() => {
                          void asyncRepository
                            .reportMessage(groupId, msg.id, reportReason, actor)
                            .then((res) => {
                              if (res.ok) {
                                setReportingId(null);
                                setReportReason("");
                                setNotice(cm.reportSent);
                              } else {
                                setNotice(sm.errorActionFailed);
                              }
                            });
                        }}
                      >
                        {cm.reportBtn}
                      </button>
                    </div>
                  )}
                </article>
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>
      )}

      {notice && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#f8fbf5] px-3 py-2 text-sm text-ink">
          <span>{notice}</span>
          {failedDraft && (
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#c9564e] bg-white px-3 text-xs font-bold text-[#9b2c25]"
              onClick={() => {
                void handleSend(failedDraft);
              }}
            >
              <RotateCcw size={14} aria-hidden />
              <span>{sm.retryBtn}</span>
            </button>
          )}
        </div>
      )}

      <form
        className="grid gap-2 rounded-2xl border border-line bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
      >
        <textarea
          ref={inputRef}
          rows={2}
          maxLength={CONNECT_MAX_MESSAGE_CHARS}
          placeholder={cm.messagePlaceholder}
          aria-label={cm.messagePlaceholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full rounded-xl border border-line p-3 text-base text-ink focus:border-green focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className={`inline-flex min-h-12 items-center gap-2 rounded-xl border px-3.5 text-sm font-bold ${
              dictating
                ? "border-[#c9564e] bg-[#fff5f5] text-[#9b2c25]"
                : "border-line bg-[#f8fbf5] text-ink"
            }`}
            aria-pressed={dictating}
            onClick={() => {
              void handleDictateToggle();
            }}
          >
            {dictating ? <Square size={18} aria-hidden /> : <Mic size={18} aria-hidden />}
            <span>{dictating ? cm.stopListeningBtn : cm.voiceTypeBtn}</span>
          </button>

          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-green px-5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Send size={18} aria-hidden />
            <span>{cm.sendBtn}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
