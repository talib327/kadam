"use client";

import { useState } from "react";
import {
  DEMO_LOCALITIES,
  LOCAL_USER_ID,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  validateInvitationInput,
} from "@/lib/community/invitations";
import type { Invitation, InvitationInput } from "@/lib/community/types";
import { addDays } from "@/lib/streak";
import { ACTIVITIES, type Activity, type Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { InvitationCard } from "./InvitationCard";
import { PosterScanner } from "./PosterScanner";
import { POSTER_MESSAGES } from "@/messages/poster";
import type { FieldSource, ValidatedPosterDraft } from "@/lib/docAi/posterTypes";

type Props = {
  lang: Lang;
  today: string;
  userName: string;
  defaultLocality: string;
  initial?: Invitation | null;
  t: Messages;
  onCancel: () => void;
  onSubmit: (input: InvitationInput) => void;
};

export function CreateInvitation({
  lang,
  today,
  userName,
  defaultLocality,
  initial,
  t,
  onCancel,
  onSubmit,
}: Props) {
  const c = t.community;
  const pm = POSTER_MESSAGES[lang];
  const tomorrow = addDays(today, 1);

  const [step, setStep] = useState(0);
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? "walk");
  const [date, setDate] = useState(initial?.date ?? tomorrow);
  const [time, setTime] = useState(initial?.time ?? "06:00");
  const [locality, setLocality] = useState(initial?.locality ?? (defaultLocality || DEMO_LOCALITIES[0]));
  const [meetingPoint, setMeetingPoint] = useState(initial?.meetingPoint ?? "");
  const [maxParticipants, setMaxParticipants] = useState(initial?.maxParticipants ?? 8);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"manual" | "scan">("manual");
  const [posterTitle, setPosterTitle] = useState<string | null>(null);
  const [fieldSources, setFieldSources] = useState<Record<
    "activity" | "date" | "time" | "locality" | "meetingPoint" | "maxParticipants" | "note",
    FieldSource
  >>({
    activity: initial ? "user" : "default",
    date: initial ? "user" : "default",
    time: initial ? "user" : "default",
    locality: initial?.locality ? "user" : "default",
    meetingPoint: initial?.meetingPoint ? "user" : "missing",
    maxParticipants: initial ? "user" : "default",
    note: initial?.note ? "user" : "missing",
  });

  function applyPosterDraft(draft: ValidatedPosterDraft) {
    // Only overwrite fields genuinely extracted from the poster; preserve existing user-entered values!
    setPosterTitle(draft.title);
    setFieldSources((prev) => ({
      activity: draft.activity ? "extracted" : prev.activity,
      date: draft.date ? "extracted" : prev.date,
      time: draft.time ? "extracted" : prev.time,
      locality: draft.locality ? "extracted" : prev.locality,
      meetingPoint: draft.meetingPoint ? "extracted" : prev.meetingPoint,
      maxParticipants: draft.maxParticipants !== null ? "extracted" : prev.maxParticipants,
      note: draft.note ? "extracted" : prev.note,
    }));
    if (draft.activity) setActivity(draft.activity);
    if (draft.date) setDate(draft.date);
    if (draft.time) setTime(draft.time);
    if (draft.locality) setLocality(draft.locality);
    if (draft.meetingPoint) setMeetingPoint(draft.meetingPoint);
    if (draft.maxParticipants !== null) setMaxParticipants(draft.maxParticipants);
    if (draft.note) setNote(draft.note);
    setError("");
    setMode("manual");
  }

  function sourceBadge(field: keyof typeof fieldSources) {
    const src = fieldSources[field];
    const label = pm.sourceLabels[src];
    return (
      <span className="ml-2 inline-block rounded-full bg-[#eef2eb] px-2 py-0.5 text-[11px] font-semibold text-muted">
        {label}
      </span>
    );
  }

  const input: InvitationInput = {
    activity,
    locality,
    meetingPoint,
    date,
    time,
    maxParticipants,
    note,
  };

  function handleNext() {
    setError("");
    if (step === 1) {
      if (!date || date < today) return setError(c.errDate);
    }
    if (step === 2) {
      const issue = validateInvitationInput(input, today);
      if (issue === "locality") return setError(c.errLocality);
      if (issue === "meetingPoint") return setError(c.errMeeting);
      if (issue === "date") return setError(c.errDate);
    }
    if (step < 3) return setStep(step + 1);
    onSubmit(input);
  }

  const previewInvitation: Invitation = {
    id: initial?.id ?? "preview",
    activity,
    locality: locality.trim(),
    meetingPoint: meetingPoint.trim(),
    date,
    time,
    organiserId: LOCAL_USER_ID,
    organiserName: userName,
    maxParticipants,
    participantIds: initial?.participantIds ?? [LOCAL_USER_ID],
    note: note.trim() || undefined,
    cancelled: false,
    isDemo: false,
    createdAt: initial?.createdAt ?? new Date().toISOString(),
  };

  return (
    <main className="screen has-nav invitation-flow">
      <button
        type="button"
        className="quiet"
        onClick={() => {
          setError("");
          if (step === 0) onCancel();
          else setStep(step - 1);
        }}
      >
        {t.back}
      </button>

      <p className="player-step-label">{c.stepOf(step + 1, 4)}</p>
      <div className="invitation-progress" aria-hidden="true">
        {[0, 1, 2, 3].map(index => <span key={index} data-complete={index <= step}/>)}
      </div>
      <Heading>{initial ? c.editTitle : c.wizardTitle}</Heading>

      {step === 0 && !initial && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Invitation entry mode">
          <button
            type="button"
            className={mode === "manual" ? "chip" : "quiet"}
            aria-pressed={mode === "manual"}
            onClick={() => setMode("manual")}
          >
            {pm.modeManual}
          </button>
          <button
            type="button"
            className={mode === "scan" ? "chip" : "quiet"}
            aria-pressed={mode === "scan"}
            onClick={() => setMode("scan")}
          >
            {pm.modeScan}
          </button>
        </div>
      )}

      {posterTitle && mode === "manual" && (
        <p className="note" role="status">
          <strong>{pm.extractedTitleLabel}</strong> {posterTitle}
        </p>
      )}

      {mode === "scan" ? (
        <PosterScanner
          lang={lang}
          today={today}
          t={t}
          onApplyDraft={applyPosterDraft}
          onCancel={() => setMode("manual")}
        />
      ) : (
        <>
          {step === 0 && (
        <section className="wizard-section">
          <h2>
            {c.stepActivity}
            {sourceBadge("activity")}
          </h2>
          <div className="grid">
            {ACTIVITIES.map((a) => (
              <button
                key={a}
                type="button"
                className="pick"
                aria-pressed={activity === a}
                onClick={() => {
                  setActivity(a);
                  setFieldSources((prev) => ({ ...prev, activity: "user" }));
                }}
              >
                <Icon name={a} size={48} />
                {t.activity[a]}
                <span className="pick-mark">{activity === a && <Icon name="check" size={22} />}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="wizard-section">
          <h2>{c.stepWhen}</h2>
          <div className="chip-row">
            <button type="button" className="chip" aria-pressed={date === today} onClick={() => setDate(today)}>
              {t.today}
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={date === tomorrow}
              onClick={() => setDate(tomorrow)}
            >
              {c.tomorrow}
            </button>
          </div>
          <label htmlFor="invite-date" className="field-label">
            {c.otherDate}
            {sourceBadge("date")}
          </label>
          <input
            id="invite-date"
            type="date"
            min={today}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setFieldSources((prev) => ({ ...prev, date: "user" }));
            }}
          />

          <p className="field-label">
            {c.chooseTime}
            {sourceBadge("time")}
          </p>
          <div className="chip-row">
            <button type="button" className="chip" aria-pressed={time === "06:00"} onClick={() => setTime("06:00")}>
              {c.morningPreset}
            </button>
            <button type="button" className="chip" aria-pressed={time === "07:00"} onClick={() => setTime("07:00")}>
              {c.morningYogaPreset}
            </button>
            <button type="button" className="chip" aria-pressed={time === "17:30"} onClick={() => setTime("17:30")}>
              {c.eveningPreset}
            </button>
          </div>
          <input
            id="invite-time"
            type="time"
            aria-label={c.chooseTime}
            value={time}
            onChange={(e) => {
              setTime(e.target.value);
              setFieldSources((prev) => ({ ...prev, time: "user" }));
            }}
          />
        </section>
      )}

      {step === 2 && (
        <section className="wizard-section">
          <h2>{c.stepWhere}</h2>
          <p className="demo-banner">{c.publicReminder}</p>

          <label htmlFor="invite-locality" className="field-label">
            {c.localityLabel}
            {sourceBadge("locality")}
          </label>
          <input
            id="invite-locality"
            type="text"
            maxLength={40}
            value={locality}
            placeholder={c.localityPlaceholder}
            onChange={(e) => {
              setLocality(e.target.value);
              setFieldSources((prev) => ({ ...prev, locality: "user" }));
            }}
          />

          <label htmlFor="invite-place" className="field-label">
            {c.meetingPlaceLabel}
            {sourceBadge("meetingPoint")}
          </label>
          <input
            id="invite-place"
            type="text"
            maxLength={60}
            value={meetingPoint}
            placeholder={c.meetingPlacePlaceholder}
            onChange={(e) => {
              setMeetingPoint(e.target.value);
              setFieldSources((prev) => ({ ...prev, meetingPoint: "user" }));
            }}
          />

          <p className="field-label">
            {c.maxPeopleLabel}
            {sourceBadge("maxParticipants")}
          </p>
          <div className="stepper">
            <button
              type="button"
              aria-label={t.fewer}
              onClick={() => setMaxParticipants(Math.max(MIN_PARTICIPANTS, maxParticipants - 1))}
            >
              −
            </button>
            <output aria-live="polite">{maxParticipants}</output>
            <button
              type="button"
              aria-label={t.more}
              onClick={() => setMaxParticipants(Math.min(MAX_PARTICIPANTS, maxParticipants + 1))}
            >
              +
            </button>
          </div>

          <label htmlFor="invite-note" className="field-label">
            {c.noteLabel}
          </label>
          <input
            id="invite-note"
            type="text"
            maxLength={100}
            value={note}
            placeholder={c.notePlaceholder}
            onChange={(e) => setNote(e.target.value)}
          />
        </section>
      )}

      {step === 3 && (
        <section className="wizard-section">
          <h2>{c.stepPreview}</h2>
          <InvitationCard invitation={previewInvitation} lang={lang} today={today} t={t} preview />
          <p className="note">{c.confirmJoinHint}</p>
        </section>
      )}

      <p className="error" role="status">
        {error}
      </p>

      <button type="button" className="primary bottom" onClick={handleNext}>
        {step === 3 ? (initial ? c.saveChanges : c.publish) : t.next}
      </button>
        </>
      )}
    </main>
  );
}
