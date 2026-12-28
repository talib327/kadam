import { DEV_VOICE_SAMPLES, type VoiceIntent } from "@/lib/exercise/voice";
import type { SessionStatus } from "@/lib/exercise/session";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";

type Props = {
  lang: Lang;
  t: Messages;
  status: SessionStatus;
  started: boolean;
  canInstruct: boolean;
  canPrev: boolean;
  slower: boolean;
  onSpeak: () => void;
  onMic: () => void;
  onPrev: () => void;
  onRepeat: () => void;
  onPauseToggle: () => void;
  onNext: () => void;
  onSlowerToggle: () => void;
  onHelp: () => void;
  onSimulateCommand: (phrase: string) => void;
  lastIntent?: VoiceIntent | null;
};

export function ExerciseControls({
  lang,
  t,
  status,
  started,
  canInstruct,
  canPrev,
  slower,
  onSpeak,
  onMic,
  onPrev,
  onRepeat,
  onPauseToggle,
  onNext,
  onSlowerToggle,
  onHelp,
  onSimulateCommand,
}: Props) {
  const ex = t.exercise;
  const isPaused = status === "PAUSED";
  const samples = DEV_VOICE_SAMPLES[lang];

  return (
    <div className="player-controls">
      <div className="voice-row">
        <button type="button" className="quiet voice-btn" disabled={!canInstruct} onClick={onSpeak}>
          <Icon name="volume" size={26} />
          <span>{ex.speaker}</span>
        </button>
        <button
          type="button"
          className="quiet voice-btn"
          aria-pressed={slower}
          onClick={onSlowerToggle}
        >
          <span>{slower ? ex.normalSpeedBtn : ex.slowerBtn}</span>
        </button>
        <button type="button" className="quiet voice-btn" onClick={onMic}>
          <Icon name="mic" size={26} />
          <span>{ex.speaker === "Listen" ? "Voice" : ex.mic}</span>
        </button>
      </div>

      <div className="control-grid">
        <button type="button" className="ctrl-btn" onClick={onPrev} disabled={!canInstruct || !canPrev}>
          <Icon name="prev" size={28} />
          <span>{ex.previous}</span>
        </button>

        <button type="button" className="ctrl-btn" disabled={!canInstruct} onClick={onRepeat}>
          <Icon name="repeat" size={26} />
          <span>{ex.repeat}</span>
        </button>

        <button type="button" className="ctrl-btn primary-ctrl" disabled={!started} onClick={onPauseToggle}>
          <Icon name={isPaused ? "play" : "pause"} size={28} />
          <span>{isPaused ? ex.resume : ex.pause}</span>
        </button>

        <button type="button" className="ctrl-btn" disabled={!canInstruct} onClick={onNext}>
          <Icon name="next" size={28} />
          <span>{ex.next}</span>
        </button>
      </div>

      <button type="button" className="link help-link" onClick={onHelp}>
        <Icon name="help" size={20} />
        <span>{ex.help}</span>
      </button>

      <details className="dev-voice">
        <summary>{ex.devVoiceSummary}</summary>
        <p className="dev-voice-note">{ex.mockVoiceNote}</p>
        <div className="chip-row">
          {samples.map((sample) => (
            <button
              key={`${sample.intent}-${sample.phrase}`}
              type="button"
              className="chip"
              onClick={() => onSimulateCommand(sample.phrase)}
            >
              {sample.phrase}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
