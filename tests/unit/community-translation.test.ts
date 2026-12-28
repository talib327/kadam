import { describe, expect, it } from "vitest";
import type { ConnectMessage } from "@/lib/community/connectTypes";
import {
  MockMessageTranslator,
  translateMessageOnDemand,
} from "@/lib/community/messageTranslation";
import { getTranslationRoute } from "@/lib/i18n/capabilities";

function makeMessage(overrides: Partial<ConnectMessage> = {}): ConnectMessage {
  return {
    id: "m-1",
    clientMsgId: "c-1",
    groupId: "g-1",
    senderId: "u-ramesh",
    senderName: "Ramesh (Demo)",
    originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
    sourceLang: "hi",
    createdAt: "2026-12-27T06:00:00.000Z",
    deliveryState: "sent",
    translations: {},
    ...overrides,
  };
}

describe("Kadam Connect — multilingual translation (hi / kn / bn / en)", () => {
  it("translates Hindi original accurately for Kannada and Bengali viewers while skipping Hindi", async () => {
    const translator = new MockMessageTranslator();
    const msg = makeMessage();

    const hi = await translateMessageOnDemand({ message: msg, targetLang: "hi", translator });
    expect(hi).toEqual({ ok: false, reason: "same_language" });
    expect(translator.callCount).toBe(0);

    const kn = await translateMessageOnDemand({ message: msg, targetLang: "kn", translator });
    expect(kn.ok).toBe(true);
    if (kn.ok) expect(kn.translation.translatedText).toContain("6");

    const bn = await translateMessageOnDemand({ message: msg, targetLang: "bn", translator });
    expect(bn.ok).toBe(true);
    if (bn.ok) expect(bn.translation.translatedText).toContain("6");

    expect(translator.callCount).toBe(2);
  });

  it("reuses cached translations without extra provider calls", async () => {
    const translator = new MockMessageTranslator();
    const msg = makeMessage();
    const first = await translateMessageOnDemand({ message: msg, targetLang: "kn", translator });
    expect(first.ok && first.fromCache).toBe(false);
    if (!first.ok) return;

    const cachedMsg = makeMessage({ translations: { kn: first.translation } });
    const second = await translateMessageOnDemand({ message: cachedMsg, targetLang: "kn", translator });
    expect(second.ok && second.fromCache).toBe(true);
    expect(translator.callCount).toBe(1);
  });

  it("deduplicates concurrent in-flight requests scoped by groupId + messageId + targetLang", async () => {
    const translator = new MockMessageTranslator();
    const msg = makeMessage({ id: "m-dedup", groupId: "g-alpha" });
    const [r1, r2, r3] = await Promise.all([
      translateMessageOnDemand({ message: msg, targetLang: "bn", translator }),
      translateMessageOnDemand({ message: msg, targetLang: "bn", translator }),
      translateMessageOnDemand({ message: msg, targetLang: "bn", translator }),
    ]);
    expect(r1.ok && r2.ok && r3.ok).toBe(true);
    expect(translator.callCount).toBe(1);
  });

  it("preserves original text and refuses to fabricate unknown or deleted translations", async () => {
    const translator = new MockMessageTranslator();
    const unknown = makeMessage({ id: "m-unk", originalText: "कुछ अनजानी बात।" });
    const res = await translateMessageOnDemand({ message: unknown, targetLang: "ta", translator });
    expect(res).toEqual({ ok: false, reason: "pivot_disabled" });

    const deleted = makeMessage({ deletedAt: "2026-12-27T07:00:00.000Z" });
    expect(await translateMessageOnDemand({ message: deleted, targetLang: "kn", translator })).toEqual({
      ok: false,
      reason: "deleted",
    });
  });

  it("classifies direct English<->Indic pairs vs Indic<->Indic pivot_required pairs", () => {
    expect(getTranslationRoute("hi", "hi")).toBe("same");
    expect(getTranslationRoute("en", "hi")).toBe("direct");
    expect(getTranslationRoute("or", "en")).toBe("direct");
    expect(getTranslationRoute("hi", "kn")).toBe("pivot_required");
    expect(getTranslationRoute("bn", "ta")).toBe("pivot_required");
  });
});
