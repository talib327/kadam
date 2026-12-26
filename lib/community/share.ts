import { addDays } from "@/lib/streak";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { formatTimeDisplay, getLocalizedInvitationField } from "./invitations";
import type { Invitation } from "./types";

/**
 * Generates a natural Hindi or Kannada invitation message for WhatsApp / Copy / Web Share.
 * Intentionally excludes private activity history, phone numbers, and fake join links.
 */
export function buildShareMessage(
  inv: Invitation,
  lang: Lang,
  today: string,
  t: Messages,
): string {
  const activityName = t.activity[inv.activity];
  const meetingPoint = inv.isDemo ? getLocalizedInvitationField(inv, "meetingPoint", lang) : inv.locality;
  const timeText = formatTimeDisplay(inv.time, lang);
  const dateText =
    inv.date === today
      ? t.today
      : inv.date === addDays(today, 1)
        ? t.community.tomorrow
        : inv.date;

  return t.community.shareTemplate(activityName, meetingPoint, dateText, timeText);
}

/** Builds a WhatsApp compose URL without sending anything automatically. */
export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export async function copyInvitationText(message: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(message);
    return true;
  } catch {
    return false;
  }
}

export async function shareInvitationNative(title: string, message: string): Promise<boolean> {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  try {
    await navigator.share({ title, text: message });
    return true;
  } catch {
    return false;
  }
}
