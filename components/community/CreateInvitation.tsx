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

      {step === 0 && (
        <section className="wizard-section">
          <h2>{c.stepActivity}</h2>
          <div className="grid">
            {ACTIVITIES.map((a) => (
              <button
                key={a}
                type="button"
                className="pick"
                aria-pressed={activity === a}
                onClick={() => setActivity(a)}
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
          </label>
          <input
            id="invite-date"
            type="date"
            min={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <p className="field-label">{c.chooseTime}</p>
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
            onChange={(e) => setTime(e.target.value)}
          />
        </section>
      )}

      {step === 2 && (
        <section className="wizard-section">
          <h2>{c.stepWhere}</h2>
          <p className="demo-banner">{c.publicReminder}</p>

          <label htmlFor="invite-locality" className="field-label">
            {c.localityLabel}
          </label>
          <input
            id="invite-locality"
            type="text"
            maxLength={40}
            value={locality}
            placeholder={c.localityPlaceholder}
            onChange={(e) => setLocality(e.target.value)}
          />

          <label htmlFor="invite-place" className="field-label">
            {c.meetingPlaceLabel}
          </label>
          <input
            id="invite-place"
            type="text"
            maxLength={60}
            value={meetingPoint}
            placeholder={c.meetingPlacePlaceholder}
            onChange={(e) => setMeetingPoint(e.target.value)}
          />

          <p className="field-label">{c.maxPeopleLabel}</p>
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
    </main>
  );
}
