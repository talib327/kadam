import type { ExerciseCategory, ExerciseItem } from "./types";

export const EXERCISE_CATEGORIES: readonly ExerciseCategory[] = [
  "morning_movement",
  "chair_based",
  "gentle_stretching",
  "beginner_yoga",
  "guided_walking",
  "breathing",
] as const;

/**
 * DEMONSTRATION CATALOG ONLY.
 * All entries have reviewStatus: "demo" and contain short placeholder prompts
 * for testing the guided session experience. They are NOT medical advice and
 * must be reviewed and approved by a qualified professional before publication.
 * Hindi and Kannada strings are drafts awaiting native-speaker review.
 */
export const EXERCISE_CATALOG: readonly ExerciseItem[] = [
  {
    id: "demo-morning-movement",
    category: "morning_movement",
    title: {
      hi: "सुबह की हल्की शुरुआत (डेमो)",
      kn: "ಬೆಳಗಿನ ಸರಳ ಚಲನೆ (ಡೆಮೊ)",
      en: "Gentle morning start (demo)",
    },
    summary: {
      hi: "प्रदर्शन सत्र — समीक्षा के बाद असली निर्देश जोड़े जाएँगे।",
      kn: "ಪ್ರದರ್ಶನ ಅವಧಿ — ಪರಿಶೀಲನೆಯ ನಂತರ ನಿಜವಾದ ಸೂಚನೆಗಳನ್ನು ಸೇರಿಸಲಾಗುವುದು.",
      en: "Demo session. Reviewed exercise instructions will be added later.",
    },
    estimatedMinutes: 3,
    difficulty: "easy",
    posture: "either",
    illustration: "morning",
    activityType: "other",
    reviewStatus: "demo",
    steps: [
      {
        id: "mm-1",
        instruction: {
          hi: "डेमो चरण 1: आराम से खड़े हों या बैठें। जब तैयार हों, आगे बढ़ें।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಆರಾಮವಾಗಿ ನಿಂತಿರಿ ಅಥವಾ ಕುಳಿತುಕೊಳ್ಳಿ. ಸಿದ್ಧರಾದಾಗ ಮುಂದೆ ಹೋಗಿ.",
          en: "Demo step 1: A sample of standing or sitting comfortably. Continue when you are ready.",
        },
        durationSeconds: 15,
        illustration: "morning",
      },
      {
        id: "mm-2",
        instruction: {
          hi: "डेमो चरण 2: यह केवल प्रदर्शन निर्देश है। कभी भी रुक सकते हैं।",
          kn: "ಡೆಮೊ ಹಂತ 2: ಇದು ಕೇವಲ ಪ್ರದರ್ಶನ ಸೂಚನೆಯಾಗಿದೆ. ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು.",
          en: "Demo step 2: This is a demonstration instruction only. You can stop at any time.",
        },
        durationSeconds: 20,
        illustration: "morning",
      },
      {
        id: "mm-3",
        instruction: {
          hi: "डेमो चरण 3: समाप्त करने से पहले एक पल आराम से रुकें।",
          kn: "ಡೆಮೊ ಹಂತ 3: ಮುಗಿಸುವ ಮೊದಲು ಒಂದು ಕ್ಷಣ ಆರಾಮವಾಗಿ ನಿಲ್ಲಿ.",
          en: "Demo step 3: Pause comfortably for a moment before finishing.",
        },
        durationSeconds: 15,
        illustration: "breath",
      },
    ],
  },
  {
    id: "demo-chair-based",
    category: "chair_based",
    title: {
      hi: "कुर्सी पर सरल अभ्यास (डेमो)",
      kn: "ಕುರ್ಚಿ ಮೇಲೆ ಸರಳ ಅಭ್ಯಾಸ (ಡೆಮೊ)",
      en: "Simple chair exercises (demo)",
    },
    summary: {
      hi: "बैठकर चलने वाला प्रदर्शन सत्र — पेशेवर समीक्षा लंबित।",
      kn: "ಕುಳಿತು ಮಾಡುವ ಪ್ರದರ್ಶನ ಅವಧಿ — ತಜ್ಞರ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ.",
      en: "A seated demonstration session, awaiting professional review.",
    },
    estimatedMinutes: 4,
    difficulty: "easy",
    posture: "seated",
    illustration: "chair",
    activityType: "other",
    reviewStatus: "demo",
    steps: [
      {
        id: "cb-1",
        instruction: {
          hi: "डेमो चरण 1: किसी मजबूत कुर्सी पर आराम से बैठने का नमूना।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಗಟ್ಟಿಯಾದ ಕುರ್ಚಿಯಲ್ಲಿ ಆರಾಮವಾಗಿ ಕುಳಿತುಕೊಳ್ಳುವ ಮಾದರಿ.",
          en: "Demo step 1: A sample of sitting comfortably on a sturdy chair.",
        },
        durationSeconds: 15,
        illustration: "chair",
      },
      {
        id: "cb-2",
        instruction: {
          hi: "डेमो चरण 2: निर्देश की समीक्षा होने तक यह केवल डेमो पाठ है।",
          kn: "ಡೆಮೊ ಹಂತ 2: ಸೂಚನೆಗಳ ಪರಿಶೀಲನೆಯವರೆಗೆ ಇದು ಕೇವಲ ಡೆಮೊ ಪಠ್ಯವಾಗಿದೆ.",
          en: "Demo step 2: This is placeholder text until the instructions are reviewed.",
        },
        durationSeconds: 20,
        illustration: "chair",
      },
      {
        id: "cb-3",
        instruction: {
          hi: "डेमो चरण 3: आराम करें और पूरा होने पर आगे का बटन दबाएँ।",
          kn: "ಡೆಮೊ ಹಂತ 3: ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ ಮತ್ತು ಮುಗಿದ ಮೇಲೆ ಮುಂದೆ ಒತ್ತಿರಿ.",
          en: "Demo step 3: Rest, then press Next when you are ready.",
        },
        durationSeconds: 15,
        illustration: "breath",
      },
    ],
  },
  {
    id: "demo-gentle-stretching",
    category: "gentle_stretching",
    title: {
      hi: "हल्का खिंचाव (डेमो)",
      kn: "ಸರಳ ಸ್ಟ್ರೆಚಿಂಗ್ (ಡೆಮೊ)",
      en: "Gentle stretching (demo)",
    },
    summary: {
      hi: "केवल इंटरफ़ेस परीक्षण के लिए प्रदर्शन सत्र।",
      kn: "ಇಂಟರ್‌ಫೇಸ್ ಪರೀಕ್ಷೆಗೆ ಮಾತ್ರ ಪ್ರದರ್ಶನ ಅವಧಿ.",
      en: "A demonstration session for testing the interface only.",
    },
    estimatedMinutes: 3,
    difficulty: "gentle",
    posture: "either",
    illustration: "stretch",
    activityType: "other",
    reviewStatus: "demo",
    steps: [
      {
        id: "gs-1",
        instruction: {
          hi: "डेमो चरण 1: बिना ज़ोर लगाए आराम से खड़े होने या बैठने का नमूना।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಒತ್ತಡವಿಲ್ಲದೆ ಆರಾಮವಾಗಿ ನಿಲ್ಲುವ ಅಥವಾ ಕುಳಿತುಕೊಳ್ಳುವ ಮಾದರಿ.",
          en: "Demo step 1: A sample of standing or sitting comfortably without strain.",
        },
        durationSeconds: 15,
        illustration: "stretch",
      },
      {
        id: "gs-2",
        instruction: {
          hi: "डेमो चरण 2: असली अभ्यास निर्देश विशेषज्ञ की अनुमति से जुड़ेंगे।",
          kn: "ಡೆಮೊ ಹಂತ 2: ನಿಜವಾದ ಅಭ್ಯಾಸ ಸೂಚನೆಗಳು ತಜ್ಞರ ಒಪ್ಪಿಗೆಯ ನಂತರ ಸೇರುತ್ತವೆ.",
          en: "Demo step 2: Real exercise instructions will be added after professional approval.",
        },
        durationSeconds: 20,
        illustration: "stretch",
      },
    ],
  },
  {
    id: "demo-beginner-yoga",
    category: "beginner_yoga",
    title: {
      hi: "सरल योग परिचय (डेमो)",
      kn: "ಸರಳ ಯೋಗ ಪರಿಚಯ (ಡೆಮೊ)",
      en: "Beginner yoga introduction (demo)",
    },
    summary: {
      hi: "ध्वनि-आधारित योग अनुभव का प्रदर्शन सत्र।",
      kn: "ಧ್ವನಿ ಆಧಾರಿತ ಯೋಗ ಅನುಭವದ ಪ್ರದರ್ಶನ ಅವಧಿ.",
      en: "A demonstration of the voice-guided yoga experience.",
    },
    estimatedMinutes: 5,
    difficulty: "gentle",
    posture: "seated",
    illustration: "yoga",
    activityType: "yoga",
    reviewStatus: "demo",
    steps: [
      {
        id: "by-1",
        instruction: {
          hi: "डेमो चरण 1: शांत जगह पर आराम से बैठने का प्रदर्शन चरण।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಶಾಂತ ಸ್ಥಳದಲ್ಲಿ ಆರಾಮವಾಗಿ ಕುಳಿತುಕೊಳ್ಳುವ ಪ್ರದರ್ಶನ ಹಂತ.",
          en: "Demo step 1: A sample of sitting comfortably in a quiet place.",
        },
        durationSeconds: 15,
        illustration: "yoga",
      },
      {
        id: "by-2",
        instruction: {
          hi: "डेमो चरण 2: असुविधा लगे तो तुरंत रुक जाएँ। यह डेमो पाठ है।",
          kn: "ಡೆಮೊ ಹಂತ 2: ಅಸೌಕರ್ಯ ಎನಿಸಿದರೆ ತಕ್ಷಣ ನಿಲ್ಲಿಸಿ. ಇದು ಡೆಮೊ ಪಠ್ಯವಾಗಿದೆ.",
          en: "Demo step 2: Stop immediately if you feel discomfort. This is demo text.",
        },
        durationSeconds: 20,
        illustration: "yoga",
      },
      {
        id: "by-3",
        instruction: {
          hi: "डेमो चरण 3: सामान्य साँस लेते हुए सत्र समाप्त करें।",
          kn: "ಡೆಮೊ ಹಂತ 3: ಸಹಜವಾಗಿ ಉಸಿರಾಡುತ್ತಾ ಅವಧಿಯನ್ನು ಮುಗಿಸಿ.",
          en: "Demo step 3: Finish the session while breathing normally.",
        },
        durationSeconds: 15,
        illustration: "breath",
      },
    ],
  },
  {
    id: "demo-guided-walking",
    category: "guided_walking",
    title: {
      hi: "साथ में टहलना (डेमो)",
      kn: "ಜೊತೆಗೆ ನಡಿಗೆ (ಡೆಮೊ)",
      en: "Walking together (demo)",
    },
    summary: {
      hi: "अपनी सहज गति से चलने का प्रदर्शन सत्र।",
      kn: "ನಿಮ್ಮ ಸಹಜ ವೇಗದಲ್ಲಿ ನಡೆಯುವ ಪ್ರದರ್ಶನ ಅವಧಿ.",
      en: "A demonstration session for walking at your own comfortable pace.",
    },
    estimatedMinutes: 5,
    difficulty: "easy",
    posture: "standing",
    illustration: "walk",
    activityType: "walk",
    reviewStatus: "demo",
    steps: [
      {
        id: "gw-1",
        instruction: {
          hi: "डेमो चरण 1: सुरक्षित और समतल जगह पर खड़े होने का नमूना।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಸುರಕ್ಷಿತ ಮತ್ತು ಸಮತಟ್ಟಾದ ಜಾಗದಲ್ಲಿ ನಿಲ್ಲುವ ಮಾದರಿ.",
          en: "Demo step 1: A sample of standing in a safe, level place.",
        },
        durationSeconds: 15,
        illustration: "walk",
      },
      {
        id: "gw-2",
        instruction: {
          hi: "डेमो चरण 2: यह केवल समय और नियंत्रण दिखाने वाला डेमो चरण है।",
          kn: "ಡೆಮೊ ಹಂತ 2: ಇದು ಕೇವಲ ಸಮಯ ಮತ್ತು ನಿಯಂತ್ರಣ ತೋರಿಸುವ ಡೆಮೊ ಹಂತವಾಗಿದೆ.",
          en: "Demo step 2: This demo step only shows the timer and controls.",
        },
        durationSeconds: 25,
        illustration: "walk",
      },
      {
        id: "gw-3",
        instruction: {
          hi: "डेमो चरण 3: रुककर आराम करने का प्रदर्शन चरण।",
          kn: "ಡೆಮೊ ಹಂತ 3: ನಿಂತು ವಿಶ್ರಾಂತಿ ಪಡೆಯುವ ಪ್ರದರ್ಶನ ಹಂತ.",
          en: "Demo step 3: A sample of stopping and resting.",
        },
        durationSeconds: 15,
        illustration: "morning",
      },
    ],
  },
  {
    id: "demo-breathing",
    category: "breathing",
    title: {
      hi: "शांत साँस का अभ्यास (डेमो)",
      kn: "ಶಾಂತ ಉಸಿರಾಟದ ಅಭ್ಯಾಸ (ಡೆಮೊ)",
      en: "Calm breathing (demo)",
    },
    summary: {
      hi: "धीमे और आरामदायक लय का प्रदर्शन सत्र।",
      kn: "ನಿಧಾನ ಮತ್ತು ಆರಾಮದಾಯಕ ಲಯದ ಪ್ರದರ್ಶನ ಅವಧಿ.",
      en: "A demonstration session with a slow, comfortable rhythm.",
    },
    estimatedMinutes: 2,
    difficulty: "easy",
    posture: "seated",
    illustration: "breath",
    activityType: "yoga",
    reviewStatus: "demo",
    steps: [
      {
        id: "br-1",
        instruction: {
          hi: "डेमो चरण 1: आराम से बैठें और अपनी सामान्य साँस पर ध्यान दें।",
          kn: "ಡೆಮೊ ಹಂತ 1: ಆರಾಮವಾಗಿ ಕುಳಿತುಕೊಂಡು ನಿಮ್ಮ ಸಹಜ ಉಸಿರಾಟವನ್ನು ಗಮನಿಸಿ.",
          en: "Demo step 1: Sit comfortably and notice your normal breathing.",
        },
        durationSeconds: 15,
        illustration: "breath",
      },
      {
        id: "br-2",
        instruction: {
          hi: "डेमो चरण 2: पेशेवर समीक्षा के बाद यहाँ अंतिम निर्देश दिखेंगे।",
          kn: "ಡೆಮೊ ಹಂತ 2: ತಜ್ಞರ ಪರಿಶೀಲನೆಯ ನಂತರ ಇಲ್ಲಿ ಅಂತಿಮ ಸೂಚನೆಗಳು ಕಾಣುತ್ತವೆ.",
          en: "Demo step 2: Reviewed instructions will appear here after professional review.",
        },
        durationSeconds: 15,
        illustration: "breath",
      },
    ],
  },
];

export function filterExercisesByCategory(
  exercises: readonly ExerciseItem[],
  category: ExerciseCategory | "all",
): ExerciseItem[] {
  if (category === "all") return [...exercises];
  return exercises.filter((item) => item.category === category);
}
