import { afterEach, expect, it, vi } from "vitest";
import { formatDate, formatDateTimeIST, parseDurationMinutes } from "@/lib/i18n/formatting";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { messages } from "@/messages";
import { rooted } from "@/messages/rooted";
import { odiaMonths, odiaWeekdaysFull } from "@/messages/odiaCalendar";

afterEach(() => { vi.restoreAllMocks(); });

it.each(SUPPORTED_LANGS)("distinguishes Resume and Reset in %s", lang => {
  expect(messages[lang].exercise.resume).not.toBe(rooted[lang].reset);
});

it("keeps calendar and announcement dates in Odia without browser support", () => {
  vi.spyOn(Intl.DateTimeFormat, "supportedLocalesOf").mockReturnValue([]);
  odiaWeekdaysFull.forEach((name, i) => {
    expect(formatDate("2026-12-" + (21+i), "or", {weekday: "long"})).toBe(name);
  });
  odiaMonths.forEach((name, i) => {
    const day = "2024-" + String(i+1).padStart(2, "0") + "-01";
    expect(formatDate(day, "or", {month: "long"})).toBe(name);
  });
  expect(formatDate("2024-02-29", "or")).toContain("ଫେବୃଆରୀ");
  expect(formatDateTimeIST("2026-12-31T18:30:00Z", "or")).toContain("ଜାନୁଆରୀ");
  expect(formatDateTimeIST("2026-12-31T18:29:59Z", "or")).toContain("ଡିସେମ୍ବର");
});

it("uses the browser's calendar for supported locales", () => {
  for (const lang of SUPPORTED_LANGS) {
    const locale = lang + "-IN";
    if (Intl.DateTimeFormat.supportedLocalesOf(locale).length) {
      const options = {weekday:"long", month:"long", day:"numeric"} as const;
      expect(formatDate("2026-12-27", lang, options)).toBe(
        new Date("2026-12-27").toLocaleDateString(locale, {...options,timeZone:"UTC"}));
    }
  }
});

it.each(["", " ", "0", "-1", "1.5", "181", "1e2", "30abc", "३०.५", "१८१", "0x10", "+2", "2 3"])(
  "rejects invalid minutes %s", value => expect(parseDurationMinutes(value)).toBeNull());
it("accepts boundaries and mixed scripts", () => {
  expect(parseDurationMinutes("১")).toBe(1);
  expect(parseDurationMinutes(" १８० ")).toBeNull();
  expect(parseDurationMinutes(" १8୦ ")).toBe(180);
});
