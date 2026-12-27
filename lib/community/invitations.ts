import { formatNumber } from "@/lib/i18n/formatting";
import { addDays, todayInIndia } from "@/lib/streak";
import type { Activity, Lang } from "@/lib/types";
import type { CommunityState, Invitation, InvitationInput, InvitationStatus, TimeFilter } from "./types";

// English labels also cover older saved demo invitations without rewriting user data.
const ENGLISH_DEMO_LABELS: Record<string, { title: string; meetingPoint: string; organiserName: string; note?: string }> = {
  "demo-morning-walk": {
    "title": "Morning walk",
    "meetingPoint": "Community Park (main gate)",
    "organiserName": "Ramesh (Demo)",
    "note": "An easy 20–30 minute walk."
  },
  "demo-badminton-today": {
    "title": "Play badminton",
    "meetingPoint": "Local Playground",
    "organiserName": "Meera (Demo)",
    "note": "A friendly game. Everyone is welcome."
  },
  "demo-group-yoga": {
    "title": "Group yoga",
    "meetingPoint": "Community Ground",
    "organiserName": "Lakshmi (Demo)",
    "note": "Bring your own mat."
  },
  "demo-evening-walk": {
    "title": "Evening walk",
    "meetingPoint": "Riverside Park",
    "organiserName": "Suresh (Demo)",
    "note": "An evening walk at a gentle pace."
  },
  "demo-shanti-walk": {
    "title": "Morning walk (full)",
    "meetingPoint": "Shanti Garden Gate",
    "organiserName": "Kamla (Demo)"
  }
};

export const LOCAL_USER_ID = "local-user";
export const MIN_PARTICIPANTS = 2;
export const MAX_PARTICIPANTS = 30;

/** Fictional sample localities for prototype filtering (no GPS, no real distances). */
export const DEMO_LOCALITIES: readonly string[] = [
  "Gandhi Nagar",
  "Shanti Puram",
  "Nehru Colony",
  "Kamla Chowk",
] as const;

/** Parses an IST "YYYY-MM-DD" + "HH:MM" pair into epoch ms. */
export function invitationTimestampIST(date: string, time: string): number {
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : "06:00";
  return new Date(`${date}T${safeTime}:00+05:30`).getTime();
}

/** Returns current IST time string "HH:MM" (useful for testing & display). */
export function isInvitationExpired(inv: Invitation, now = new Date()): boolean {
  const graceMs = 2 * 60 * 60 * 1000; // stays visible briefly after start so participants can mark done
  const startMs = invitationTimestampIST(inv.date, inv.time);
  const today = todayInIndia(now);
  if (inv.date < addDays(today, -1)) return true;
  return now.getTime() > startMs + graceMs && inv.date < today;
}

/** True once the activity's scheduled start time has passed (participants can confirm completion). */
export function hasScheduledTimePassed(inv: Invitation, now = new Date()): boolean {
  return now.getTime() >= invitationTimestampIST(inv.date, inv.time);
}

/** Preserves Kadam's today & yesterday only logging rule when confirming an event. */
export function canConfirmActivityCompletion(
  inv: Invitation,
  userId: string,
  today: string,
  now = new Date(),
): boolean {
  if (inv.cancelled) return false;
  if (!inv.participantIds.includes(userId)) return false;
  if (inv.confirmedCompletedBy?.includes(userId)) return false;
  const yesterday = addDays(today, -1);
  if (inv.date !== today && inv.date !== yesterday) return false;
  return hasScheduledTimePassed(inv, now);
}

export function getInvitationStatus(
  inv: Invitation,
  userId: string,
  now = new Date(),
): InvitationStatus {
  if (inv.cancelled) return "cancelled";
  if (isInvitationExpired(inv, now)) return "expired";
  if (inv.participantIds.includes(userId)) return "joined";
  if (inv.participantIds.length >= inv.maxParticipants) return "full";
  return "available";
}

export function formatTimeDisplay(time: string, lang: Lang): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return time;
  const h24 = Number(match[1]);
  const mins = match[2];
  const h12 = h24 % 12 || 12;
  if (lang === "en") return `${h12}:${mins} ${h24 < 12 ? "AM" : "PM"}`;
  if (lang === "hi") {
    const period = h24 < 12 ? "सुबह" : h24 < 16 ? "दोपहर" : h24 < 20 ? "शाम" : "रात";
    return `${period} ${h12}:${mins}`;
  }
  if (lang === "kn") {
    const period = h24 < 12 ? "ಬೆಳಗ್ಗೆ" : h24 < 16 ? "ಮಧ್ಯಾಹ್ನ" : h24 < 20 ? "ಸಂಜೆ" : "ರಾತ್ರಿ";
    return `${period} ${h12}:${mins}`;
  }
  // Draft Bengali time-of-day labels — requires native Bengali speaker review.
  const period = h24 < 12 ? "সকাল" : h24 < 15 ? "দুপুর" : h24 < 18 ? "বিকেল" : h24 < 20 ? "সন্ধ্যা" : "রাত";
  const bnMins = formatNumber(Number(mins), "bn").padStart(2, "০");
  return `${period} ${formatNumber(h12, "bn")}:${bnMins}`;
}

export function getLocalizedInvitationField(
  inv: Invitation,
  field: "title" | "meetingPoint" | "organiserName" | "note",
  lang: Lang,
): string {
  const demo = inv.demoLabels?.[lang]?.[field]
    ?? (lang === "en" && inv.isDemo ? ENGLISH_DEMO_LABELS[inv.id]?.[field] : undefined);
  if (demo) return demo;
  if (field === "title") return inv.title ?? "";
  if (field === "note") return inv.note ?? "";
  return inv[field];
}

export function filterDiscoveryInvitations(
  state: CommunityState,
  options: {
    userId: string;
    today: string;
    timeFilter: TimeFilter;
    activityFilter: Activity | "all";
    now?: Date;
  },
): Invitation[] {
  const now = options.now ?? new Date();
  const tomorrow = addDays(options.today, 1);
  const localityQuery = state.selectedLocality.trim().toLowerCase();

  return state.invitations
    .filter((inv) => {
      if (inv.cancelled) return false;
      if (isInvitationExpired(inv, now)) return false;
      if (state.blockedOrganiserIds.includes(inv.organiserId)) return false;
      if (localityQuery && inv.locality.trim().toLowerCase() !== localityQuery) {
        return false;
      }
      if (options.timeFilter === "today" && inv.date !== options.today) return false;
      if (options.timeFilter === "tomorrow" && inv.date !== tomorrow) return false;
      if (options.activityFilter !== "all" && inv.activity !== options.activityFilter) return false;
      return true;
    })
    .sort((a, b) => invitationTimestampIST(a.date, a.time) - invitationTimestampIST(b.date, b.time));
}

export function validateInvitationInput(input: InvitationInput, today: string): string | null {
  if (!input.locality.trim()) return "locality";
  if (!input.meetingPoint.trim()) return "meetingPoint";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date < today) return "date";
  if (!/^\d{2}:\d{2}$/.test(input.time)) return "time";
  if (
    !Number.isFinite(input.maxParticipants) ||
    input.maxParticipants < MIN_PARTICIPANTS ||
    input.maxParticipants > MAX_PARTICIPANTS
  ) {
    return "maxParticipants";
  }
  return null;
}

/** Generates dynamic future demonstration invitations (clearly fictional demo listings). */
export function buildDemoInvitations(today: string): Invitation[] {
  const tomorrow = addDays(today, 1);
  const created = `${today}T05:00:00+05:30`;

  return [
    {
      id: "demo-morning-walk",
      activity: "walk",
      locality: "Gandhi Nagar",
      meetingPoint: "Community Park",
      date: tomorrow,
      time: "06:00",
      organiserId: "demo-org-ramesh",
      organiserName: "Ramesh (Demo)",
      maxParticipants: 10,
      participantIds: ["demo-org-ramesh", "demo-p-1", "demo-p-2", "demo-p-3"],
      cancelled: false,
      isDemo: true,
      createdAt: created,
      demoLabels: {
        en: ENGLISH_DEMO_LABELS["demo-morning-walk"],
        hi: {
          title: "सुबह की सैर",
          meetingPoint: "कम्युनिटी पार्क (मुख्य गेट)",
          organiserName: "रमेश जी (डेमो)",
          note: "आराम से 20–30 मिनट चलेंगे।",
        },
        kn: {
          title: "ಬೆಳಗಿನ ನಡಿಗೆ",
          meetingPoint: "ಕಮ್ಯುನಿಟಿ ಪಾರ್ಕ್ (ಮುಖ್ಯ ದ್ವಾರ)",
          organiserName: "ರಮೇಶ್ (ಡೆಮೊ)",
          note: "ಆರಾಮವಾಗಿ 20–30 ನಿಮಿಷ ನಡೆಯೋಣ.",
        },
        bn: {
          title: "সকালের হাঁটা",
          meetingPoint: "কমিউনিটি পার্ক (মূল গেট)",
          organiserName: "রমেশ (ডেমো)",
          note: "আরামে ২০–৩০ মিনিট হাঁটব।",
        },
      },
    },
    {
      id: "demo-badminton-today",
      activity: "badminton",
      locality: "Gandhi Nagar",
      meetingPoint: "Local Playground",
      date: today,
      time: "17:00",
      organiserId: "demo-org-meera",
      organiserName: "Meera (Demo)",
      maxParticipants: 4,
      participantIds: ["demo-org-meera", "demo-p-4", "demo-p-5"],
      cancelled: false,
      isDemo: true,
      createdAt: created,
      demoLabels: {
        en: ENGLISH_DEMO_LABELS["demo-badminton-today"],
        hi: {
          title: "बैडमिंटन खेलें",
          meetingPoint: "स्थानीय खेल मैदान",
          organiserName: "मीरा जी (डेमो)",
          note: "हल्का खेल, सबका स्वागत है।",
        },
        kn: {
          title: "ಬ್ಯಾಡ್ಮಿಂಟನ್",
          meetingPoint: "ಸ್ಥಳೀಯ ಆಟದ ಮೈದಾನ",
          organiserName: "ಮೀರಾ (ಡೆಮೊ)",
          note: "ಸರಳ ಆಟ, ಎಲ್ಲರಿಗೂ ಸ್ವಾಗತ.",
        },
        bn: {
          title: "ব্যাডমিন্টন খেলা",
          meetingPoint: "স্থানীয় খেলার মাঠ",
          organiserName: "মীরা (ডেমো)",
          note: "বন্ধুত্বপূর্ণ খেলা, সবাই স্বাগত।",
        },
      },
    },
    {
      id: "demo-group-yoga",
      activity: "yoga",
      locality: "Gandhi Nagar",
      meetingPoint: "Community Ground",
      date: tomorrow,
      time: "07:00",
      organiserId: "demo-org-lakshmi",
      organiserName: "Lakshmi (Demo)",
      maxParticipants: 15,
      participantIds: ["demo-org-lakshmi", "demo-p-6", "demo-p-7", "demo-p-8", "demo-p-9", "demo-p-10"],
      cancelled: false,
      isDemo: true,
      createdAt: created,
      demoLabels: {
        en: ENGLISH_DEMO_LABELS["demo-group-yoga"],
        hi: {
          title: "सामूहिक योग",
          meetingPoint: "कम्युनिटी ग्राउंड",
          organiserName: "लक्ष्मी जी (डेमो)",
          note: "अपनी चटाई साथ लाएँ।",
        },
        kn: {
          title: "ಗುಂಪು ಯೋಗ",
          meetingPoint: "ಕಮ್ಯುನಿಟಿ ಗ್ರೌಂಡ್",
          organiserName: "ಲಕ್ಷ್ಮಿ (ಡೆಮೊ)",
          note: "ನಿಮ್ಮ ಚಾಪೆ ತಂದುಕೊಳ್ಳಿ.",
        },
        bn: {
          title: "দলগত যোগব্যায়াম",
          meetingPoint: "কমিউনিটি মাঠ",
          organiserName: "লক্ষ্মী (ডেমো)",
          note: "নিজের মাদুর সাথে আনুন।",
        },
      },
    },
    {
      id: "demo-evening-walk",
      activity: "walk",
      locality: "Gandhi Nagar",
      meetingPoint: "Riverside Park",
      date: today,
      time: "17:30",
      organiserId: "demo-org-suresh",
      organiserName: "Suresh (Demo)",
      maxParticipants: 8,
      participantIds: ["demo-org-suresh", "demo-p-11"],
      cancelled: false,
      isDemo: true,
      createdAt: created,
      demoLabels: {
        en: ENGLISH_DEMO_LABELS["demo-evening-walk"],
        hi: {
          title: "शाम की सैर",
          meetingPoint: "नदी किनारे पार्क",
          organiserName: "सुरेश जी (डेमो)",
          note: "धीमी चाल से शाम की सैर।",
        },
        kn: {
          title: "ಸಂಜೆಯ ನಡಿಗೆ",
          meetingPoint: "ನದಿ ತೀರದ ಪಾರ್ಕ್",
          organiserName: "ಸುರೇಶ್ (ಡೆಮೊ)",
          note: "ನಿಧಾನವಾಗಿ ಸಂಜೆಯ ನಡಿಗೆ.",
        },
        bn: {
          title: "সন্ধ্যার হাঁটা",
          meetingPoint: "নদীর ধারের পার্ক",
          organiserName: "সুরেশ (ডেমো)",
          note: "ধীর গতিতে সন্ধ্যার হাঁটা।",
        },
      },
    },
    {
      id: "demo-shanti-walk",
      activity: "walk",
      locality: "Shanti Puram",
      meetingPoint: "Shanti Garden Gate",
      date: tomorrow,
      time: "06:30",
      organiserId: "demo-org-kamla",
      organiserName: "Kamla (Demo)",
      maxParticipants: 6,
      participantIds: ["demo-org-kamla", "demo-p-12", "demo-p-13", "demo-p-14", "demo-p-15", "demo-p-16"],
      cancelled: false,
      isDemo: true,
      createdAt: created,
      demoLabels: {
        en: ENGLISH_DEMO_LABELS["demo-shanti-walk"],
        hi: {
          title: "सुबह की सैर (भरा हुआ)",
          meetingPoint: "शांति गार्डन गेट",
          organiserName: "कमला जी (डेमो)",
        },
        kn: {
          title: "ಬೆಳಗಿನ ನಡಿಗೆ (ತುಂಬಿದೆ)",
          meetingPoint: "ಶಾಂತಿ ಗಾರ್ಡನ್ ಗೇಟ್",
          organiserName: "ಕಮಲಾ (ಡೆಮೊ)",
        },
        bn: {
          title: "সকালের হাঁটা (ভর্তি)",
          meetingPoint: "শান্তি গার্ডেন গেট",
          organiserName: "কমলা (ডেমো)",
        },
      },
    },
  ];
}
