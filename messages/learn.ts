import { formatNumber } from "@/lib/i18n/formatting";
import type { Lang } from "@/lib/types";

export type LearnMessages = {
  sectionTitle: string;
  sectionHint: string;
  awaitingBadge: string;
  postureSeated: string;
  postureStandingChair: string;
  openBtn: string;
  startBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  repeatBtn: string;
  nextBtn: string;
  finishBtn: string;
  backBtn: string;
  stepOf: (current: number, total: number) => string;
  elapsedLabel: string;
  safetyTitle: string;
  drawingPending: string;
  audioMissing: string;
  pausedNotice: string;
  wakeLockActive: string;
  finishDemoNote: string;
  finishApprovedNote: (minutes: number) => string;
  doneTitle: string;
};

// Draft strings for Learn section (PRD §7.7 / TAD §5.6) — review by native speakers before launch.
export const learnMessages: Record<Lang, LearnMessages> = {
  en: {
    sectionTitle: "Five guided moves",
    sectionHint: "These previews are awaiting professional review. You can explore the controls without doing the moves.",
    awaitingBadge: "Awaiting approval",
    postureSeated: "Seated",
    postureStandingChair: "Standing with chair",
    openBtn: "Open guide",
    startBtn: "Start",
    pauseBtn: "Pause",
    resumeBtn: "Resume",
    repeatBtn: "Repeat",
    nextBtn: "Next step",
    finishBtn: "Finish",
    backBtn: "Back",
    stepOf: (c, total) => `Step ${c} of ${total}`,
    elapsedLabel: "Time",
    safetyTitle: "Safety first",
    drawingPending: "Drawing slot (SVG ≤ 20 KB, mirrored for viewer's left and right) awaiting yoga teacher review.",
    audioMissing: "Audio file not added yet — you can read each step here at your own pace.",
    pausedNotice: "Paused. Both voice and timer are stopped.",
    wakeLockActive: "Screen stays awake while playing.",
    finishDemoNote: "This is a placeholder preview awaiting approval, so nothing was added to your log.",
    finishApprovedNote: (minutes) => `Saved ${minutes} min as yoga.`,
    doneTitle: "Finished",
  },
  hi: {
    sectionTitle: "सीखिए: 5 सरल अभ्यास (प्रीव्यू)",
    sectionHint: "अभ्यासों की समीक्षा बाकी है। बिना अभ्यास किए बटन आज़मा सकते हैं।",
    awaitingBadge: "मंज़ूरी लंबित",
    postureSeated: "बैठकर",
    postureStandingChair: "कुर्सी के सहारे",
    openBtn: "खोलें",
    startBtn: "शुरू करें",
    pauseBtn: "रोकें",
    resumeBtn: "फिर शुरू करें",
    repeatBtn: "दोहराएँ",
    nextBtn: "अगला चरण",
    finishBtn: "समाप्त करें",
    backBtn: "पीछे",
    stepOf: (c, total) => `चरण ${c} / ${total}`,
    elapsedLabel: "समय",
    safetyTitle: "सुरक्षा सूचना",
    drawingPending: "चित्र का स्थान (समीक्षा लंबित — दर्शक के बाएँ और दाएँ के अनुसार)।",
    audioMissing: "आवाज़ फ़ाइल अभी नहीं जोड़ी गई है — आप हर चरण आराम से यहाँ पढ़ सकते हैं।",
    pausedNotice: "रुका हुआ है। आवाज़ और समय दोनों बंद हैं।",
    wakeLockActive: "अभ्यास के दौरान स्क्रीन चालू रहेगी।",
    finishDemoNote: "यह मंज़ूरी लंबित प्रीव्यू है, इसलिए यह आपकी सूची में नहीं जोड़ा गया।",
    finishApprovedNote: (minutes) => `${minutes} मिनट योग के रूप में जुड़ गए।`,
    doneTitle: "पूरा हुआ",
  },
  kn: {
    sectionTitle: "ಕಲಿಯಿರಿ: 5 ಸರಳ ಅಭ್ಯಾಸಗಳು (ಪೂರ್ವವೀಕ್ಷಣೆ)",
    sectionHint: "ಈ ಅಭ್ಯಾಸಗಳ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ. ಅಭ್ಯಾಸ ಮಾಡದೆ ಗುಂಡಿಗಳನ್ನು ಪ್ರಯತ್ನಿಸಬಹುದು.",
    awaitingBadge: "ಒಪ್ಪಿಗೆ ಬಾಕಿ",
    postureSeated: "ಕುಳಿತು",
    postureStandingChair: "ಕುರ್ಚಿ ಸಹಾಯದಿಂದ",
    openBtn: "ತೆರೆಯಿರಿ",
    startBtn: "ಶುರು ಮಾಡಿ",
    pauseBtn: "ನಿಲ್ಲಿಸಿ",
    resumeBtn: "ಮುಂದುವರಿಸಿ",
    repeatBtn: "ಮತ್ತೆ ಹೇಳಿ",
    nextBtn: "ಮುಂದಿನ ಹಂತ",
    finishBtn: "ಮುಗಿಸಿ",
    backBtn: "ಹಿಂದೆ",
    stepOf: (c, total) => `ಹಂತ ${c} / ${total}`,
    elapsedLabel: "ಸಮಯ",
    safetyTitle: "ಸುರಕ್ಷತಾ ಸೂಚನೆ",
    drawingPending: "ಚಿತ್ರದ ಸ್ಥಳ (ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ — ವೀಕ್ಷಕರ ಎಡ ಮತ್ತು ಬಲಕ್ಕೆ ಅನುಗುಣವಾಗಿ).",
    audioMissing: "ಧ್ವನಿ ಫೈಲ್ ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ — ನೀವು ಪ್ರತಿ ಹಂತವನ್ನು ಇಲ್ಲಿ ಓದಬಹುದು.",
    pausedNotice: "ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಧ್ವನಿ ಮತ್ತು ಸಮಯ ಎರಡೂ ನಿಂತಿವೆ.",
    wakeLockActive: "ಅಭ್ಯಾಸ ನಡೆಯುವಾಗ ಪರದೆ ಆನ್ ಇರುತ್ತದೆ.",
    finishDemoNote: "ಇದು ಒಪ್ಪಿಗೆ ಬಾಕಿಯಿರುವ ಪೂರ್ವವೀಕ್ಷಣೆಯಾಗಿದೆ, ಆದ್ದರಿಂದ ಪಟ್ಟಿಗೆ ಸೇರಿಸಲಿಲ್ಲ.",
    finishApprovedNote: (minutes) => `${minutes} ನಿಮಿಷ ಯೋಗವಾಗಿ ದಾಖಲಾಗಿದೆ.`,
    doneTitle: "ಪೂರ್ಣಗೊಂಡಿದೆ",
  },
  // Draft Bengali strings for Learn section — requires native Bengali speaker review before launch.
  bn: {
    sectionTitle: "পাঁচটি নির্দেশিত অনুশীলন",
    sectionHint: "এই অনুশীলনগুলোর বিশেষজ্ঞ পর্যালোচনা বাকি আছে। অনুশীলন না করেও আপনি বোতামগুলো দেখে নিতে পারেন।",
    awaitingBadge: "অনুমোদনের অপেক্ষায়",
    postureSeated: "বসে",
    postureStandingChair: "চেয়ার ধরে দাঁড়িয়ে",
    openBtn: "খুলুন",
    startBtn: "শুরু করুন",
    pauseBtn: "থামুন",
    resumeBtn: "আবার শুরু করুন",
    repeatBtn: "আবার বলুন",
    nextBtn: "পরের ধাপ",
    finishBtn: "শেষ করুন",
    backBtn: "পিছনে",
    stepOf: (c, total) => `ধাপ ${formatNumber(c, "bn")} / ${formatNumber(total, "bn")}`,
    elapsedLabel: "সময়",
    safetyTitle: "নিরাপত্তা প্রথম",
    drawingPending: "ছবির স্থান (যোগ শিক্ষকের পর্যালোচনা বাকি — দর্শকের বাম ও ডান অনুযায়ী)।",
    audioMissing: "আওয়াজ ফাইল এখনো যোগ করা হয়নি — আপনি প্রতিটি ধাপ আরামে এখানে পড়তে পারেন।",
    pausedNotice: "বিরতি দেওয়া হয়েছে। আওয়াজ ও সময় দুটোই বন্ধ আছে।",
    wakeLockActive: "অনুশীলন চলাকালীন পর্দা চালু থাকবে।",
    finishDemoNote: "এটি অনুমোদনের অপেক্ষায় থাকা একটি নমুনা প্রিভিউ, তাই এটি আপনার তালিকায় যোগ করা হয়নি।",
    finishApprovedNote: (minutes) => `${formatNumber(minutes, "bn")} মিনিট যোগব্যায়াম হিসেবে সংরক্ষিত হয়েছে।`,
    doneTitle: "সম্পন্ন",
  },
};
