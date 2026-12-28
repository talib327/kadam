import { SarvamAIClient } from "sarvamai";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";
import { ACTIVITIES, type Activity } from "@/lib/types";
import type { VoiceResponse } from "@/lib/voice/contract";

/**
 * PROVISIONAL application thresholds for Sarvam Prism activity disambiguation.
 * These values are NOT empirically validated — calibrate with real consented utterances
 * before relying on them in production.
 */
export const PRISM_MIN_PROBABILITY = 0.6;
export const PRISM_MIN_MARGIN = 0.15;
export const PRISM_MIN_BUDGET_MS = 1500;

export const PRISM_CHOICES = [...ACTIVITIES, "unclear"] as const;
export type PrismChoice = (typeof PRISM_CHOICES)[number];

export type PrismDecisionResult =
  | {
      ok: true;
      decision: Activity;
      probability: number;
      confidence: number;
      probabilities: Record<string, number>;
    }
  | {
      ok: false;
      reason: "unclear" | "low_confidence" | "disabled" | "invalid_output" | "timeout" | "budget_exhausted" | "provider_error";
      probabilities?: Record<string, number>;
    };

const ACTIVITY_CRITERIA: Record<PrismChoice, string> = {
  walk: "Completed walking, stroll, morning walk, or evening walk (e.g. 'I walked around the park', 'chala').",
  yoga: "Completed yoga, pranayama, or gentle yoga session (e.g. 'I did yoga today').",
  badminton: "Completed playing badminton.",
  table_tennis: "Completed playing table tennis or ping pong.",
  cycling: "Completed riding a bicycle or cycling (e.g. 'rode my bicycle to the market').",
  other: "Explicitly completed a different named physical activity not listed above.",
  unclear: "Future intent, navigation, group request, vague phrase like 'I played outside', health issue, or unknown.",
};

// Multilingual guardrail patterns that MUST NEVER be sent to Prism (health, nav, control, cancel/back).
const NON_ACTIVITY_RE =
  /\b(pain|hurt|ache|dizzy|fever|chest|doctor|medicine|tablet|cancel|stop|back|home|group|learn|settings|language|pause|resume|repeat|next|previous|help|plant|want to exercise|want to join|open)\b|दर्द|चोट|चक्कर|दवा|डॉक्टर|वापस|रद्द|समूह|बंद|रुको|भाषा|ನೋವು|ತಲೆಸುತ್ತು|ವೈದ್ಯ|ಗುಂಪು|ನಿಲ್ಲಿಸಿ|ব্যথা|মাথা ঘোরা|ডাক্তার|বাতিল|গোষ্ঠী|வலி|மருத்துவர்|குழு|నొప్పి|వైద్యుడు|గుంపు|दुखणे|वेदना|डॉक्टर|गट|દુખાવો|ડોક્ਟਰ|જૂથ|വേദന|ഡോക്ടർ|കൂട്ടായ്മ|ਦਰਦ|ਡਾਕਟਰ|ਸਮੂਹ|ବ୍ୟଥା|ଡାକ୍ତର|ଦଳ/i;

// Positive multilingual evidence of a physical activity description (required before calling Prism).
const POSITIVE_ACTIVITY_HINT_RE =
  /\b(walk|walked|walking|chala|chali|stroll|yoga|yog|badminton|table tennis|ping pong|cycl|bicycle|bike|exercise|played|did|kiya|karke)\b|टहला|टहली|सैर|चला|चली|योग|बैडमिंटन|साइकिल|व्यायाम|नडಿಗೆ|ನಡಿಗೆ|ನಡೆದೆ|ಯೋಗ|ಬ್ಯಾಡ್ಮಿಂಟನ್|ಸೈಕಲ್|ಹাঁটা|হেঁটে|যোগ|ব্যাডমিন্টন|সাইকেল|நடந்த|நடை|யோகா|பூப்பந்து|சைக்கிள்|నడిచ|నడక|యోగా|బ్యాడ్మింటన్|సైకిల్|चालल|योग|बॅडमिंटन|सायकल|ચાલ્ય|યોગ|બેડમિન્ટન|સાયકલ|നടന്ന|യോഗ|ബാഡ്മിന്റൺ|സൈക്കിൾ|ਸੈਰ|ਤੁਰਿ|ਯੋਗ|ਬੈਡਮਿੰਟਨ|ਸਾਈਕਲ|ଚାଲି|ଯୋଗ|ବ୍ୟାଡମିଣ୍ଟନ|ସାଇକେଲ/i;

/**
 * Ensures Prism is ONLY invoked when 105B returned `clarify` AND there is POSITIVE
 * multilingual evidence of an uncertain physical activity description — never relying
 * solely on negative keyword matching, and never firing for clear logs, navigation,
 * exercise controls, community commands, confirmations, health/distress, cancel, or back.
 */
export function shouldInvokePrismFallback(
  validated: VoiceResponse,
  transcript: string,
  pendingQuestion: string | null,
): boolean {
  if (pendingQuestion !== null) return false;
  if (validated.intent !== "clarify") return false;
  const cleaned = transcript.trim();
  if (!cleaned || cleaned.length < 3) return false;
  if (NON_ACTIVITY_RE.test(cleaned)) return false;
  return POSITIVE_ACTIVITY_HINT_RE.test(cleaned);
}

/**
 * Validates exact Decisions API (`sarvam-prism`) answer probabilities and applies
 * provisional probability + top-2 margin thresholds. Never invents confidence scores.
 */
export function evaluatePrismAnswer(
  rawAnswer: unknown,
  minProbability = PRISM_MIN_PROBABILITY,
  minMargin = PRISM_MIN_MARGIN,
): PrismDecisionResult {
  if (!rawAnswer || typeof rawAnswer !== "object") {
    return { ok: false, reason: "invalid_output" };
  }
  const ans = rawAnswer as {
    type?: unknown;
    choice?: unknown;
    confidence?: unknown;
    probabilities?: unknown;
  };
  if (ans.type !== "choice" || typeof ans.choice !== "string" || !ans.probabilities || typeof ans.probabilities !== "object") {
    return { ok: false, reason: "invalid_output" };
  }

  const rawProbs = ans.probabilities as Record<string, unknown>;
  const validProbs: Record<string, number> = {};
  for (const key of PRISM_CHOICES) {
    const v = rawProbs[key];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1) {
      validProbs[key] = v;
    }
  }
  if (Object.keys(validProbs).length === 0) {
    return { ok: false, reason: "invalid_output" };
  }

  const choice = ans.choice;
  if (!(PRISM_CHOICES as readonly string[]).includes(choice) || choice === "unclear") {
    return { ok: false, reason: "unclear", probabilities: validProbs };
  }

  const topProb = validProbs[choice];
  if (typeof topProb !== "number") {
    return { ok: false, reason: "invalid_output", probabilities: validProbs };
  }

  const sorted = Object.values(validProbs).sort((a, b) => b - a);
  const margin = sorted.length >= 2 ? sorted[0] - sorted[1] : sorted[0];
  if (topProb < minProbability || margin < minMargin) {
    return { ok: false, reason: "low_confidence", probabilities: validProbs };
  }

  const confidence =
    typeof ans.confidence === "number" && Number.isFinite(ans.confidence) && ans.confidence >= 0 && ans.confidence <= 1
      ? ans.confidence
      : topProb;

  return {
    ok: true,
    decision: choice as Activity,
    probability: topProb,
    confidence,
    probabilities: validProbs,
  };
}

/**
 * Calls Sarvam Prism Decisions API (`client.decisions.create`) ONLY when explicitly enabled.
 * Strictly bounded by remaining request budget and zero retries.
 */
export async function classifyUncertainActivityWithPrism(params: {
  transcript: string;
  remainingBudgetMs: number;
  client?: Pick<SarvamAIClient, "decisions">;
  minProbability?: number;
  minMargin?: number;
}): Promise<PrismDecisionResult> {
  if (params.remainingBudgetMs < PRISM_MIN_BUDGET_MS) {
    return { ok: false, reason: "budget_exhausted" };
  }
  const key = params.client ? "mock" : getSarvamFeatureKey("SARVAM_PRISM_ENABLED");
  if (!key) {
    return { ok: false, reason: "disabled" };
  }

  const client = params.client ?? new SarvamAIClient({ apiSubscriptionKey: key });
  const timeoutSec = Math.max(1, Math.min(2, Math.floor(params.remainingBudgetMs / 1000)));
  try {
    const response = await client.decisions.create(
      {
        model: "sarvam-prism",
        state: params.transcript.slice(0, 300),
        questions: {
          activity: {
            type: "choice",
            instructions:
              "Which completed physical activity is the user describing? Pick 'unclear' for vague phrases, future intent, navigation, or non-activities.",
            criteria: ACTIVITY_CRITERIA,
          },
        },
      },
      { timeoutInSeconds: timeoutSec, maxRetries: 0 },
    );
    return evaluatePrismAnswer(
      response?.answers?.activity,
      params.minProbability,
      params.minMargin,
    );
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "provider_error" };
  }
}
