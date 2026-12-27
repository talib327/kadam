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
  if (lang === "bn") {
    const period = h24 < 12 ? "সকাল" : h24 < 15 ? "দুপুর" : h24 < 18 ? "বিকেল" : h24 < 20 ? "সন্ধ্যা" : "রাত";
    const bnMins = formatNumber(Number(mins), "bn").padStart(2, "০");
    return `${period} ${formatNumber(h12, "bn")}:${bnMins}`;
  }
  const zero = formatNumber(0, lang);
  const localTime = `${formatNumber(h12, lang)}:${formatNumber(Number(mins), lang).padStart(2, zero)}`;
  if (lang === "ta") {
    const period = h24 < 12 ? "காலை" : h24 < 16 ? "மதியம்" : h24 < 20 ? "மாலை" : "இரவு";
    return `${period} ${localTime}`;
  }
  if (lang === "te") {
    const period = h24 < 12 ? "ఉదయం" : h24 < 16 ? "మధ్యాహ్నం" : h24 < 20 ? "సాయంత్రం" : "రాత్రి";
    return `${period} ${localTime}`;
  }
  if (lang === "mr") {
    const period = h24 < 12 ? "सकाळी" : h24 < 16 ? "दुपारी" : h24 < 20 ? "संध्याकाळी" : "रात्री";
    return `${period} ${localTime}`;
  }
  if (lang === "gu") {
    const period = h24 < 12 ? "સવારે" : h24 < 16 ? "બપોરે" : h24 < 20 ? "સાંજે" : "રાત્રે";
    return `${period} ${localTime}`;
  }
  if (lang === "ml") {
    const period = h24 < 12 ? "രാവിലെ" : h24 < 16 ? "ഉച്ചയ്ക്ക്" : h24 < 20 ? "വൈകുന്നേരം" : "രാത്രി";
    return `${period} ${localTime}`;
  }
  if (lang === "pa") {
    const period = h24 < 12 ? "ਸਵੇਰੇ" : h24 < 16 ? "ਦੁਪਹਿਰ" : h24 < 20 ? "ਸ਼ਾਮ" : "ਰਾਤ";
    return `${period} ${localTime}`;
  }
  const period = h24 < 12 ? "ସକାଳ" : h24 < 16 ? "ଅପରାହ୍ଣ" : h24 < 20 ? "ସନ୍ଧ୍ୟା" : "ରାତି";
  return `${period} ${localTime}`;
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
        ta: {
          title: "காலை நடை",
          meetingPoint: "சமூக பூங்கா (முக்கிய வாசல்)",
          organiserName: "ரமேஷ் (டெமோ)",
          note: "மெதுவாக 20–30 நிமிடம் நடப்போம்.",
        },
        te: {
          title: "ఉదయం నడక",
          meetingPoint: "కమ్యూనిటీ పార్క్ (ప్రధాన గేట్)",
          organiserName: "రమేష్ (డెమో)",
          note: "నెమ్మదిగా 20–30 నిమిషాలు నడుద్దాం.",
        },
        mr: {
          title: "सकाळचे चालणे",
          meetingPoint: "कम्युनिटी पार्क (मुख्य गेट)",
          organiserName: "रमेश (डेमो)",
          note: "आरामशीर २०–३० मिनिटे चालूया.",
        },
        gu: {
          title: "સવારનું ચાલવું",
          meetingPoint: "કમ્યુનિટી પાર્ક (મુખ્ય ગેટ)",
          organiserName: "રમેશ (ડેમો)",
          note: "આરામથી ૨૦–૩૦ મિનિટ ચાલીશું.",
        },
        ml: {
          title: "രാവിലെയുള്ള നടത്തം",
          meetingPoint: "കമ്മ്യൂണിറ്റി പാർക്ക് (പ്രധാന ഗേറ്റ്)",
          organiserName: "രമേശ് (ഡെമോ)",
          note: "പതുക്കെ 20–30 മിനിറ്റ് നടക്കാം.",
        },
        pa: {
          title: "ਸਵੇਰ ਦੀ ਸੈਰ",
          meetingPoint: "ਕਮਿਊਨਿਟੀ ਪਾਰਕ (ਮੁੱਖ ਗੇਟ)",
          organiserName: "ਰਮੇਸ਼ (ਡੈਮੋ)",
          note: "ਆਰਾਮ ਨਾਲ 20–30 ਮਿੰਟ ਤੁਰੀਏ।",
        },
        or: {
          title: "ସକାଳ ଚାଲିବା",
          meetingPoint: "କମ୍ୟୁନିଟି ପାର୍କ (ମୁଖ୍ୟ ଗେଟ୍)",
          organiserName: "ରମେଶ (ଡେମୋ)",
          note: "ଆରାମରେ ୨୦–୩୦ ମିନିଟ ଚାଲିବା।",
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
        ta: {
          title: "பூப்பந்து விளையாடுவோம்",
          meetingPoint: "உள்ளூர் விளையாட்டு மைதானம்",
          organiserName: "மீரா (டெமோ)",
          note: "நட்பான விளையாட்டு. அனைவரும் வரலாம்.",
        },
        te: {
          title: "బ్యాడ్మింటన్ ఆట",
          meetingPoint: "స్థానిక ఆట మైదానం",
          organiserName: "మీరా (డెమో)",
          note: "స్నేహపూర్వక ఆట. అందరికీ స్వాగతం.",
        },
        mr: {
          title: "बॅडमिंटन खेळा",
          meetingPoint: "स्थानिक खेळाचे मैदान",
          organiserName: "मीरा (डेमो)",
          note: "हलका खेळ, सर्वांचे स्वागत आहे.",
        },
        gu: {
          title: "બેડમિન્ટન રમો",
          meetingPoint: "સ્થાનિક રમતનું મેદાન",
          organiserName: "મીરા (ડેમો)",
          note: "હળવી રમત, સૌનું સ્વાગત છે.",
        },
        ml: {
          title: "ബാഡ്മിന്റൺ കളി",
          meetingPoint: "പ്രാദേശിക കളിസ്ഥലം",
          organiserName: "മീര (ഡെമോ)",
          note: "സൗഹൃദ കളി. എല്ലാവർക്കും സ്വാഗതം.",
        },
        pa: {
          title: "ਬੈਡਮਿੰਟਨ ਖੇਡੋ",
          meetingPoint: "ਸਥਾਨਕ ਖੇਡ ਮੈਦਾਨ",
          organiserName: "ਮੀਰਾ (ਡੈਮੋ)",
          note: "ਹਲਕੀ ਖੇਡ, ਸਭ ਦਾ ਸਵਾਗਤ ਹੈ।",
        },
        or: {
          title: "ବ୍ୟାଡମିଣ୍ଟନ ଖେଳ",
          meetingPoint: "ସ୍ଥାନୀୟ ଖେଳ ପଡ଼ିଆ",
          organiserName: "ମୀରା (ଡେମୋ)",
          note: "ସହଜ ଖେଳ, ସମସ୍ତଙ୍କୁ ସ୍ୱାଗତ।",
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
        ta: {
          title: "குழு யோகா",
          meetingPoint: "சமூக மைதானம்",
          organiserName: "லட்சுமி (டெமோ)",
          note: "உங்கள் பாயை எடுத்து வாருங்கள்.",
        },
        te: {
          title: "బృంద యోగా",
          meetingPoint: "కమ్యూనిటీ మైదానం",
          organiserName: "లక్ష్మి (డెమో)",
          note: "మీ చాప మీరే తెచ్చుకోండి.",
        },
        mr: {
          title: "समूह योग",
          meetingPoint: "कम्युनिटी मैदान",
          organiserName: "लक्ष्मी (डेमो)",
          note: "तुमची चटई सोबत आणा.",
        },
        gu: {
          title: "જૂથ યોગ",
          meetingPoint: "કમ્યુનિટી મેદાન",
          organiserName: "લક્ષ્મી (ડેમો)",
          note: "તમારી ચટાઈ સાથે લાવો.",
        },
        ml: {
          title: "കൂട്ടായ യോഗ",
          meetingPoint: "കമ്മ്യൂണിറ്റി മൈതാനം",
          organiserName: "ലക്ഷ്മി (ഡെമോ)",
          note: "നിങ്ങളുടെ പായ കൂടെ കൊണ്ടുവരിക.",
        },
        pa: {
          title: "ਸਮੂਹ ਯੋਗ",
          meetingPoint: "ਕਮਿਊਨਿਟੀ ਮੈਦਾਨ",
          organiserName: "ਲਕਸ਼ਮੀ (ਡੈਮੋ)",
          note: "ਆਪਣੀ ਚਟਾਈ ਨਾਲ ਲਿਆਓ।",
        },
        or: {
          title: "ଦଳଗତ ଯୋଗ",
          meetingPoint: "କମ୍ୟୁନିଟି ପଡ଼ିଆ",
          organiserName: "ଲକ୍ଷ୍ମୀ (ଡେମୋ)",
          note: "ନିଜ ମସିଣା ସାଙ୍ଗରେ ଆଣନ୍ତୁ।",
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
        ta: {
          title: "மாலை நடை",
          meetingPoint: "ஆற்றங்கரை பூங்கா",
          organiserName: "சுரேஷ் (டெமோ)",
          note: "மெதுவான வேகத்தில் மாலை நடை.",
        },
        te: {
          title: "సాయంత్రం నడక",
          meetingPoint: "నది ఒడ్డు పార్క్",
          organiserName: "సురేష్ (డెమో)",
          note: "నెమ్మదిగా సాయంత్రం నడక.",
        },
        mr: {
          title: "संध्याकाळचे चालणे",
          meetingPoint: "नदीकिनारी पार्क",
          organiserName: "सुरेश (डेमो)",
          note: "संथ गतीने संध्याकाळची फेरी.",
        },
        gu: {
          title: "સાંજનું ચાલવું",
          meetingPoint: "નદીકિનારાનો પાર્ક",
          organiserName: "સુરેશ (ડેમો)",
          note: "ધીમી ગતિએ સાંજનું ચાલવું.",
        },
        ml: {
          title: "വൈകുന്നേര നടത്തം",
          meetingPoint: "പുഴയോര പാർക്ക്",
          organiserName: "സുരേഷ് (ഡെമോ)",
          note: "പതുക്കെ വൈകുന്നേര നടത്തം.",
        },
        pa: {
          title: "ਸ਼ਾਮ ਦੀ ਸੈਰ",
          meetingPoint: "ਨਦੀ ਕੰਢੇ ਪਾਰਕ",
          organiserName: "ਸੁਰੇਸ਼ (ਡੈਮੋ)",
          note: "ਹੌਲੀ ਰਫ਼ਤਾਰ ਨਾਲ ਸ਼ਾਮ ਦੀ ਸੈਰ।",
        },
        or: {
          title: "ସନ୍ଧ୍ୟା ଚାଲିବା",
          meetingPoint: "ନଦୀକୂଳ ପାର୍କ",
          organiserName: "ସୁରେଶ (ଡେମୋ)",
          note: "ଧୀର ଗତିରେ ସନ୍ଧ୍ୟା ଭ୍ରମଣ।",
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
        ta: {
          title: "காலை நடை (நிரம்பியது)",
          meetingPoint: "சாந்தி கார்டன் வாசல்",
          organiserName: "கமலா (டெமோ)",
        },
        te: {
          title: "ఉదయం నడక (నిండింది)",
          meetingPoint: "శాంతి గార్డెన్ గేట్",
          organiserName: "కమల (డెమో)",
        },
        mr: {
          title: "सकाळचे चालणे (भरलेले)",
          meetingPoint: "शांती गार्डन गेट",
          organiserName: "कमला (डेमो)",
        },
        gu: {
          title: "સવારનું ચાલવું (ભરાઈ ગયું)",
          meetingPoint: "શાંતિ ગાર્ડન ગેટ",
          organiserName: "કમલા (ડેમો)",
        },
        ml: {
          title: "രാവിലെയുള്ള നടത്തം (നിറഞ്ഞു)",
          meetingPoint: "ശാന്തി ഗാർഡൻ ഗേറ്റ്",
          organiserName: "കമല (ഡെമോ)",
        },
        pa: {
          title: "ਸਵੇਰ ਦੀ ਸੈਰ (ਭਰਿਆ ਹੋਇਆ)",
          meetingPoint: "ਸ਼ਾਂਤੀ ਗਾਰਡਨ ਗੇਟ",
          organiserName: "ਕਮਲਾ (ਡੈਮੋ)",
        },
        or: {
          title: "ସକାଳ ଚାଲିବା (ପୂର୍ଣ୍ଣ)",
          meetingPoint: "ଶାନ୍ତି ଗାର୍ଡେନ ଗେଟ୍",
          organiserName: "କମଳା (ଡେମୋ)",
        },
      },
    },
  ];
}
