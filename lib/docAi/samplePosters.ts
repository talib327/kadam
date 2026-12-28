import { addDays } from "@/lib/streak";
import type { SamplePosterFixture } from "./posterTypes";

/**
 * Seven clearly labeled synthetic activity poster fixtures for zero-credit demo & testing.
 * These are NOT live Document AI results.
 */
export function buildSamplePosterFixtures(today: string): SamplePosterFixture[] {
  const inTwoDays = addDays(today, 2);
  const inThreeDays = addDays(today, 3);
  const inFourDays = addDays(today, 4);

  return [
    {
      id: "sample-hi-yoga",
      labelKey: "hiYoga",
      lang: "hi",
      previewSummary: "सुबह का योग शिविर · Gandhi Nagar · 06:30",
      rawExtraction: {
        title: "सुबह का योग शिविर",
        activity: "योग",
        date: inTwoDays,
        time: "०६:३०",
        locality: "Gandhi Nagar",
        meetingPoint: "गांधी पार्क मुख्य द्वार",
        maxParticipants: "१५",
        note: "अपनी चटाई साथ लाएँ।",
      },
    },
    {
      id: "sample-kn-walk",
      labelKey: "knWalk",
      lang: "kn",
      previewSummary: "ಬೆಳಗಿನ ನಡಿಗೆ ಗುಂಪು · Shanti Puram · 06:00",
      rawExtraction: {
        title: "ಬೆಳಗಿನ ನಡಿಗೆ ಗುಂಪು",
        activity: "ನಡಿಗೆ",
        date: inThreeDays,
        time: "06:00",
        locality: "Shanti Puram",
        meetingPoint: "ಶಾಂತಿ ಉದ್ಯಾನವನ ಗೇಟ್",
        maxParticipants: 12,
        note: "ಎಲ್ಲರಿಗೂ ಸ್ವಾಗತ.",
      },
    },
    {
      id: "sample-bn-fitness",
      labelKey: "bnFitness",
      lang: "bn",
      previewSummary: "সকালের হাঁটা ও ব্যায়াম · Nehru Colony · 07:00",
      rawExtraction: {
        title: "সকালের হাঁটা ও ব্যায়াম",
        activity: "হাঁটা",
        date: inTwoDays,
        time: "০৭:০০",
        locality: "Nehru Colony",
        meetingPoint: "কমিউনিটি মাঠ",
        maxParticipants: "১০",
        note: "জলের বোতল আনুন।",
      },
    },
    {
      id: "sample-ta-cycling",
      labelKey: "taCycling",
      lang: "ta",
      previewSummary: "காலை சைக்கிள் பயணம் · Kamla Chowk · 06:15",
      rawExtraction: {
        title: "காலை சைக்கிள் பயணம்",
        activity: "சைக்கிள்",
        date: inFourDays,
        time: "06:15",
        locality: "Kamla Chowk",
        meetingPoint: "பூங்கா நுழைவு வாயில்",
        maxParticipants: 8,
        note: "பாதுகாப்பாக ஓட்டுங்கள்.",
      },
    },
    {
      id: "sample-incomplete",
      labelKey: "incomplete",
      lang: "en",
      previewSummary: "Evening Walk (missing date & meeting point)",
      rawExtraction: {
        title: "Evening Walk",
        activity: "walk",
        locality: "Gandhi Nagar",
      },
    },
    {
      id: "sample-ambiguous-date",
      labelKey: "ambiguousDate",
      lang: "en",
      previewSummary: "Park Yoga — 04/05/2027 (ambiguous DD/MM vs MM/DD)",
      rawExtraction: {
        title: "Park Yoga Meetup",
        activity: "yoga",
        date: "04/05/2027",
        time: "07:00",
        locality: "Shanti Puram",
        meetingPoint: "Main Gate",
      },
    },
    {
      id: "sample-unsupported",
      labelKey: "unsupported",
      lang: "en",
      previewSummary: "Unsupported non-poster document (rejected safely)",
      rawExtraction: {
        unsupportedDocument: true,
      },
    },
  ];
}
