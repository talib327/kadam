"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, FileImage, Sparkles, X } from "lucide-react";
import { requestPosterExtraction } from "@/lib/docAi/posterClient";
import {
  POSTER_ALLOWED_MIME,
  POSTER_MAX_BYTES,
  type ValidatedPosterDraft,
} from "@/lib/docAi/posterTypes";
import { validatePosterExtraction, validatePosterFile } from "@/lib/docAi/posterValidator";
import { buildSamplePosterFixtures } from "@/lib/docAi/samplePosters";
import { POSTER_MESSAGES } from "@/messages/poster";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";

type Props = {
  lang: Lang;
  today: string;
  t: Messages;
  onApplyDraft: (draft: ValidatedPosterDraft) => void;
  onCancel: () => void;
};

export function PosterScanner({ lang, today, t, onApplyDraft, onCancel }: Props) {
  const pm = POSTER_MESSAGES[lang];
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<ValidatedPosterDraft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const samples = buildSamplePosterFixtures(today);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function clearFile() {
    abortRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setDraft(null);
    setError("");
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    clearFile();
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const check = validatePosterFile(file, header);
    if (!check.ok) {
      if (check.error === "too_large") setError(pm.tooLarge);
      else if (check.error === "empty_file") setError(pm.emptyFile);
      else setError(pm.unsupportedFile);
      return;
    }
    setSelectedFile(file);
    if (file.type === "image/jpeg" || file.type === "image/png") {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  async function handleExtractFile() {
    if (!selectedFile || busy) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setDraft(null);
    const res = await requestPosterExtraction({ file: selectedFile, lang, signal: controller.signal });
    setBusy(false);
    if (!res.ok) {
      setError(
        res.reason === "too_large"
          ? pm.tooLarge
          : pm.unavailableLive,
      );
      return;
    }
    setDraft(validatePosterExtraction(res.extraction, today, false));
  }

  function handleSelectSample(sampleId: string) {
    const sample = samples.find((s) => s.id === sampleId);
    if (!sample) return;
    clearFile();
    setDraft(validatePosterExtraction(sample.rawExtraction, today, true));
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-[#fafcf7] p-4" data-poster-scanner>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">{pm.title}</h2>
          <p className="mt-1 text-xs text-muted">{pm.privacyNote}</p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
          onClick={() => {
            clearFile();
            onCancel();
          }}
        >
          <X size={16} aria-hidden />
          <span>{t.back}</span>
        </button>
      </div>

      <div className="grid gap-2 rounded-xl border border-line bg-white p-3">
        <label htmlFor="poster-file-input" className="text-sm font-semibold text-ink">
          {pm.chooseFile}
        </label>
        <input
          id="poster-file-input"
          type="file"
          accept={POSTER_ALLOWED_MIME.join(",")}
          onChange={(e) => {
            void handleFileChange(e);
          }}
          className="block w-full text-sm text-ink"
        />

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Selected activity poster preview"
            className="max-h-48 w-full rounded-xl border border-line object-contain bg-[#f4f7ef]"
          />
        )}

        {selectedFile && !previewUrl && (
          <p className="flex items-center gap-2 text-sm text-ink">
            <FileImage size={18} aria-hidden />
            <span className="break-all">{selectedFile.name}</span>
          </p>
        )}

        {selectedFile && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-xl bg-green px-4 text-sm font-bold text-white disabled:opacity-50"
              onClick={() => {
                void handleExtractFile();
              }}
            >
              {busy ? pm.extracting : pm.extractBtn}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
              onClick={clearFile}
            >
              {pm.clearBtn}
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-2 rounded-xl border border-[#f0d88b] bg-[#fffaf0] p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#6e5200]">
          <Sparkles size={16} aria-hidden />
          <span>{pm.sampleHeading}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="min-h-11 rounded-xl border border-[#e0c36e] bg-white px-3 text-xs font-semibold text-ink"
              onClick={() => handleSelectSample(sample.id)}
            >
              {pm.sampleLabels[sample.labelKey]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="status" className="rounded-xl border border-[#e0a29e] bg-[#fff5f5] p-3 text-sm text-[#8a231c]">
          {error}
        </p>
      )}

      {draft && (
        <div className="grid gap-3 rounded-xl border border-line bg-white p-4" data-poster-review>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">{pm.reviewTitle}</h3>
            {draft.isDemoFixture && (
              <span className="rounded-full bg-[#fff3cf] px-2.5 py-0.5 text-xs font-bold text-[#6e5200]">
                {pm.demoBadge}
              </span>
            )}
          </div>

          {draft.warnings.length > 0 && (
            <div role="alert" className="grid gap-1 rounded-xl border border-[#e0b84b] bg-[#fffaf0] p-3 text-xs text-[#6e5200]">
              <strong className="flex items-center gap-1.5">
                <AlertTriangle size={14} aria-hidden />
                {pm.warningsHeading}
              </strong>
              <ul className="list-disc pl-4">
                {draft.warnings.map((w) => (
                  <li key={w}>{w.replaceAll("_", " ")}</li>
                ))}
              </ul>
            </div>
          )}

          {draft.warnings.includes("unsupported_document") ? (
            <p className="text-sm text-muted">{pm.unsupportedBody}</p>
          ) : (
            <>
              {draft.title && (
                <p className="rounded-lg bg-[#f4f7ef] px-3 py-2 text-sm text-ink break-words">
                  <strong>{pm.extractedTitleLabel}</strong> {draft.title}
                </p>
              )}
              <dl className="grid gap-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Activity</dt>
                  <dd className="text-ink">
                    {draft.activity ? t.activity[draft.activity] : "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.activity}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Date</dt>
                  <dd className="text-ink">
                    {draft.date ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.date}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Time</dt>
                  <dd className="text-ink">
                    {draft.time ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.time}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Locality</dt>
                  <dd className="text-ink break-words">
                    {draft.locality ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.locality}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Meeting point</dt>
                  <dd className="text-ink break-words">
                    {draft.meetingPoint ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.meetingPoint}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Max participants</dt>
                  <dd className="text-ink">
                    {draft.maxParticipants ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.maxParticipants}</span>
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="font-semibold text-muted">Note</dt>
                  <dd className="text-ink break-words">
                    {draft.note ?? "Missing"} ·{" "}
                    <span className="text-xs font-bold text-green">{draft.sources.note}</span>
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                className="min-h-12 rounded-xl bg-green px-4 text-sm font-bold text-white"
                onClick={() => onApplyDraft(draft)}
              >
                {pm.applyBtn}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
