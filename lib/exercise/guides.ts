import type { GuideMove } from "./guideTypes";

const SAFETY_LINE = {
  en: "Stop if you feel chest pain, dizziness or trouble breathing, and get medical help.",
  hi: "सीने में दर्द, चक्कर या साँस की तकलीफ़ हो तो तुरंत रुकिए और डॉक्टर की मदद लीजिए।",
  kn: "ಎದೆ ನೋವು, ತಲೆಸುತ್ತು ಅಥವಾ ಉಸಿರಾಟದ ತೊಂದರೆ ಆದರೆ ತಕ್ಷಣ ನಿಲ್ಲಿಸಿ, ವೈದ್ಯರ ಸಹಾಯ ಪಡೆಯಿರಿ.",
  bn: "বুকে ব্যথা, মাথা ঘোরা বা শ্বাস নিতে কষ্ট হলে সঙ্গে সঙ্গে থামুন এবং ডাক্তারের সাহায্য নিন।",
};

const PLACEHOLDER_STEP = {
  en: "Placeholder slot awaiting Akash's approved English steps and yoga teacher review.",
  hi: "यह स्थान अभी खाली है। आकाश के अंग्रेज़ी चरण और योग शिक्षक की मंज़ूरी के बाद यहाँ निर्देश जोड़े जाएँगे।",
  kn: "ಈ ಸ್ಥಳ ಇನ್ನೂ ಖಾಲಿ ಇದೆ. ಆಕಾಶ್ ಅವರ ಇಂಗ್ಲಿಷ್ ಹಂತಗಳು ಮತ್ತು ಯೋಗ ಶಿಕ್ಷಕರ ಒಪ್ಪಿಗೆಯ ನಂತರ ಇಲ್ಲಿ ಸೂಚನೆಗಳನ್ನು ಸೇರಿಸಲಾಗುವುದು.",
  bn: "এই স্থানটি এখনো খালি আছে। আকাশের অনুমোদিত ইংরেজি ধাপ এবং যোগ শিক্ষকের পর্যালোচনার পরে এখানে নির্দেশনা যোগ করা হবে।",
};

const PLACEHOLDER_FINISH = {
  en: "Preview complete. Once approved, Finish will save your minutes as yoga.",
  hi: "प्रीव्यू पूरा हुआ। मंज़ूरी के बाद समाप्ति पर समय योग के रूप में दर्ज होगा।",
  kn: "ಪೂರ್ವವೀಕ್ಷಣೆ ಮುಗಿಯಿತು. ಒಪ್ಪಿಗೆಯ ನಂತರ ಮುಗಿಸಿದಾಗ ಸಮಯ ಯೋಗವಾಗಿ ದಾಖಲಾಗುತ್ತದೆ.",
  bn: "প্রিভিউ সম্পন্ন হয়েছে। অনুমোদনের পরে শেষ বোতামে চাপ দিলে সময়টি যোগব্যায়াম হিসেবে সংরক্ষিত হবে।",
};

function makePlaceholderMove(
  id: string,
  slug: string,
  posture: GuideMove["posture"],
  title: GuideMove["title"],
  summary: GuideMove["summary"],
): GuideMove {
  return {
    id,
    slug,
    posture,
    title,
    summary,
    reviewStatus: "demo",
    drawings: [
      {
        id: "safety",
        src: `/guides/${slug}-ready.svg`,
        alt: {
          en: `${title.en} — drawing slot awaiting review`,
          hi: `${title.hi} — चित्र समीक्षा के लिए लंबित`,
          kn: `${title.kn} — ಚಿತ್ರ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ`,
          bn: `${title.bn} — ছবির পর্যালোচনা বাকি আছে`,
        },
      },
      {
        id: "step-1",
        src: `/guides/${slug}-step-1.svg`,
        alt: {
          en: `${title.en} step 1 — drawing slot awaiting review`,
          hi: `${title.hi} चरण 1 — चित्र समीक्षा के लिए लंबित`,
          kn: `${title.kn} ಹಂತ 1 — ಚಿತ್ರ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ`,
          bn: `${title.bn} ধাপ ১ — ছবির পর্যালোচনা বাকি আছে`,
        },
      },
    ],
    lines: [
      {
        id: `${slug}-safety`,
        text: SAFETY_LINE,
        tone: "serious",
        drawingId: "safety",
        audioFile: {
          en: `/audio/guides/en/${slug}-safety.mp3`,
          hi: `/audio/guides/hi/${slug}-safety.mp3`,
          kn: `/audio/guides/kn/${slug}-safety.mp3`,
        },
        pauseAfterMs: 1200,
        isSafetyLine: true,
      },
      {
        id: `${slug}-placeholder`,
        text: PLACEHOLDER_STEP,
        tone: "warm",
        drawingId: "step-1",
        audioFile: {
          en: `/audio/guides/en/${slug}-placeholder.mp3`,
          hi: `/audio/guides/hi/${slug}-placeholder.mp3`,
          kn: `/audio/guides/kn/${slug}-placeholder.mp3`,
        },
        pauseAfterMs: 1500,
      },
      {
        id: `${slug}-end`,
        text: PLACEHOLDER_FINISH,
        tone: "cheerful",
        drawingId: "step-1",
        audioFile: {
          en: `/audio/guides/en/${slug}-end.mp3`,
          hi: `/audio/guides/hi/${slug}-end.mp3`,
          kn: `/audio/guides/kn/${slug}-end.mp3`,
        },
        pauseAfterMs: 800,
      },
    ],
  };
}

/**
 * The 5 provisional gentle moves listed in PRD §7.7.
 * ZERO exercise instructions are invented here — all 5 stay reviewStatus: "demo"
 * until Akash provides English steps, a yoga teacher approves them, and native
 * speakers check the Hindi and Kannada scripts and audio.
 */
export const PROVISIONAL_GUIDES: readonly GuideMove[] = [
  makePlaceholderMove(
    "guide-neck-stretch",
    "neck-stretch",
    "seated",
    {
      en: "Neck stretch, seated",
      hi: "गर्दन का खिंचाव (बैठकर)",
      kn: "ಕತ್ತಿನ ಸ್ಟ್ರೆಚ್ (ಕುಳಿತು)",
      bn: "ঘাড়ের হালকা স্ট্রেচ (বসে)",
    },
    {
      en: "Provisional move 1 of 5 — awaiting approved steps",
      hi: "प्रस्तावित अभ्यास 1 / 5 — मंज़ूरी लंबित",
      kn: "ಪ್ರಸ್ತಾವಿತ ಅಭ್ಯಾಸ 1 / 5 — ಒಪ್ಪಿಗೆ ಬಾಕಿ",
      bn: "প্রস্তাবিত অনুশীলন ১ / ৫ — অনুমোদন বাকি",
    },
  ),
  makePlaceholderMove(
    "guide-shoulder-rolls",
    "shoulder-rolls",
    "seated",
    {
      en: "Shoulder rolls, seated",
      hi: "कंधों को घुमाना (बैठकर)",
      kn: "ಭುಜ ತಿರುಗಿಸುವುದು (ಕುಳಿತು)",
      bn: "কাঁধ ঘোরানো (বসে)",
    },
    {
      en: "Provisional move 2 of 5 — awaiting approved steps",
      hi: "प्रस्तावित अभ्यास 2 / 5 — मंज़ूरी लंबित",
      kn: "ಪ್ರಸ್ತಾವಿತ ಅಭ್ಯಾಸ 2 / 5 — ಒಪ್ಪಿಗೆ ಬಾಕಿ",
      bn: "প্রস্তাবিত অনুশীলন ২ / ৫ — অনুমোদন বাকি",
    },
  ),
  makePlaceholderMove(
    "guide-gentle-twist",
    "gentle-twist",
    "seated",
    {
      en: "Gentle twist, seated",
      hi: "हल्का मोड़ (बैठकर)",
      kn: "ಸೌಮ್ಯ ತಿರುವು (ಕುಳಿತು)",
      bn: "হালকা মোচড় (বসে)",
    },
    {
      en: "Provisional move 3 of 5 — awaiting approved steps",
      hi: "प्रस्तावित अभ्यास 3 / 5 — मंज़ूरी लंबित",
      kn: "ಪ್ರಸ್ತಾವಿತ ಅಭ್ಯಾಸ 3 / 5 — ಒಪ್ಪಿಗೆ ಬಾಕಿ",
      bn: "প্রস্তাবিত অনুশীলন ৩ / ৫ — অনুমোদন বাকি",
    },
  ),
  makePlaceholderMove(
    "guide-standing-tall",
    "standing-tall",
    "standing_chair",
    {
      en: "Standing tall, holding a chair",
      hi: "कुर्सी पकड़कर सीधे खड़े होना",
      kn: "ಕುರ್ಚಿ ಹಿಡಿದು ನೇರವಾಗಿ ನಿಲ್ಲುವುದು",
      bn: "চেয়ার ধরে সোজা হয়ে দাঁড়ানো",
    },
    {
      en: "Provisional move 4 of 5 — awaiting approved steps",
      hi: "प्रस्तावित अभ्यास 4 / 5 — मंज़ूरी लंबित",
      kn: "ಪ್ರಸ್ತಾವಿತ ಅಭ್ಯಾಸ 4 / 5 — ಒಪ್ಪಿಗೆ ಬಾಕಿ",
      bn: "প্রস্তাবিত অনুশীলন ৪ / ৫ — অনুমোদন বাকি",
    },
  ),
  makePlaceholderMove(
    "guide-chair-stand",
    "chair-stand",
    "standing_chair",
    {
      en: "Stand up from a chair",
      hi: "कुर्सी से उठना",
      kn: "ಕುರ್ಚಿಯಿಂದ ಏಳುವುದು",
      bn: "চেয়ার থেকে ওঠা",
    },
    {
      en: "Provisional move 5 of 5 — awaiting approved steps",
      hi: "प्रस्तावित अभ्यास 5 / 5 — मंज़ूरी लंबित",
      kn: "ಪ್ರಸ್ತಾವಿತ ಅಭ್ಯಾಸ 5 / 5 — ಒಪ್ಪಿಗೆ ಬಾಕಿ",
      bn: "প্রস্তাবিত অনুশীলন ৫ / ৫ — অনুমোদন বাকি",
    },
  ),
];
