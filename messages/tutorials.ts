import type { TutorialId } from "@/lib/tutorials/catalog";
import type { Lang } from "@/lib/types";

export type TutorialCopy = {
  title: string;
  body: string;
  transcript: string;
};

export type TutorialBundle = {
  heading: string;
  subheading: string;
  openBtn: string;
  backBtn: string;
  textOnlyBadge: string;
  demoBadge: string;
  transcriptLabel: string;
  noMediaNote: string;
  topics: Record<TutorialId, TutorialCopy>;
};

// Draft translations for all 7 tutorials across all 11 Kadam languages — native-speaker review required before launch.
export const TUTORIAL_MESSAGES: Record<Lang, TutorialBundle> = {
  en: {
    heading: "Learn to use Kadam",
    subheading: "Short guides to help you get around Kadam comfortably.",
    openBtn: "Learn to use Kadam",
    backBtn: "Back to Settings",
    textOnlyBadge: "Text guide",
    demoBadge: "Demo feature",
    transcriptLabel: "Transcript",
    noMediaNote: "Audio and video versions are not yet added. You can read the guide below.",
    topics: {
      how_to_use: {
        title: "How to use Kadam",
        body: "Use the three tabs at the bottom: Today, Groups and Learn. Your diary stays on this device.",
        transcript: "Open Today to see your activities and streak. Visit Groups to explore local demo groups. Visit Learn to preview gentle guided moves.",
      },
      log_activity: {
        title: "How to log a daily activity",
        body: "Tap an activity on Today to log it quickly, or press Start to time it. You can undo your latest entry anytime.",
        transcript: "Go to Today. Pick Walking, Yoga or another activity. Tap Log or Start and Finish. You can also record yesterday if you forgot.",
      },
      kadam_saathi: {
        title: "How to use Kadam Saathi",
        body: "Tap the Speak button to navigate, ask about your streak or log an activity. Kadam always asks you to confirm before saving.",
        transcript: "Tap Speak and say things like Go home, Open groups or I walked 20 minutes. Tap Yes or say Yes to save. Tap Cancel to stop.",
      },
      find_groups: {
        title: "How to find and join groups",
        body: "Open Groups to browse sample local groups and invitations. Joining requires organiser approval.",
        transcript: "Tap Groups at the bottom. Choose your locality, open a group card and tap Ask to join. Sample listings are local demos.",
      },
      group_message: {
        title: "How to send a group message",
        body: "Approved members can open the Discussion tab inside a group to write messages. This currently runs in local demo mode.",
        transcript: "Open your group, choose Discussion, type a message and tap Send. You can turn on auto-translate and always tap View original.",
      },
      virtual_plant: {
        title: "How to view the virtual plant",
        body: "Your small circular plant sits beside your streak on Today. Each active day helps it grow, and rest days never shrink it.",
        transcript: "Check the circular plant beside your daily streak on Today. Every day you record movement adds to its growth gently over time.",
      },
      exercise_companion: {
        title: "How to open Exercise Companion",
        body: "Tap Learn at the bottom to explore demo exercise previews and guides. These previews await review before full use.",
        transcript: "Tap Learn, browse or search a move, and preview it with Start, Pause and Repeat controls. Demo previews do not log activity automatically.",
      },
    },
  },
  hi: {
    heading: "कदम इस्तेमाल करना सीखें",
    subheading: "कदम को आसानी से चलाने के लिए छोटी मार्गदर्शिकाएँ।",
    openBtn: "कदम इस्तेमाल करना सीखें",
    backBtn: "सेटिंग्स पर लौटें",
    textOnlyBadge: "लिखित गाइड",
    demoBadge: "डेमो सुविधा",
    transcriptLabel: "पाठ",
    noMediaNote: "ऑडियो और वीडियो अभी जोड़े नहीं गए हैं। आप नीचे लिखा हुआ गाइड पढ़ सकते हैं।",
    topics: {
      how_to_use: {
        title: "कदम कैसे इस्तेमाल करें",
        body: "नीचे दिए गए तीन बटन देखें: आज, समूह और सीखें। आपकी डायरी इसी फ़ोन में सुरक्षित रहती है।",
        transcript: "आज पर अपनी गतिविधि और स्ट्रीक देखें। समूह में लोकल डेमो समूह देखें। सीखें में व्यायाम की झलक देखें।",
      },
      log_activity: {
        title: "रोज़ की गतिविधि कैसे दर्ज करें",
        body: "आज पेज पर किसी गतिविधि को टैप करें या शुरू दबाकर समय गिनें। गलत एंट्री को आप तुरंत वापस ले सकते हैं।",
        transcript: "आज पर जाएँ, टहलना या योग चुनें, और दर्ज करें या शुरू/समाप्त दबाएँ। आप कल की गतिविधि भी जोड़ सकते हैं।",
      },
      kadam_saathi: {
        title: "कदम साथी कैसे इस्तेमाल करें",
        body: "बोलें बटन दबाकर पेज बदलें, अपनी प्रगति पूछें या गतिविधि दर्ज करें। सेव करने से पहले कदम हमेशा आपसे पूछेगा।",
        transcript: "बोलें दबाएँ और कहें होम खोलो, समूह दिखाओ या मैं 20 मिनट टहला। सेव करने के लिए हाँ दबाएँ या बोलें।",
      },
      find_groups: {
        title: "समूह कैसे ढूँढ़ें और जुड़ें",
        body: "समूह में जाकर नमूना समूह और निमंत्रण देखें। जुड़ने के लिए एडमिन की मंज़ूरी ज़रूरी है।",
        transcript: "नीचे समूह दबाएँ, अपना इलाका चुनें और जुड़ने का अनुरोध करें। अभी सभी समूह लोकल डेमो हैं।",
      },
      group_message: {
        title: "समूह में संदेश कैसे भेजें",
        body: "मंज़ूर सदस्य चर्चा टैब में संदेश भेज सकते हैं। अभी यह लोकल डेमो मोड में चलता है।",
        transcript: "समूह खोलें, चर्चा चुनें, संदेश लिखें और भेजें दबाएँ। आप अनुवाद और मूल संदेश दोनों देख सकते हैं।",
      },
      virtual_plant: {
        title: "अपना पौधा कैसे देखें",
        body: "आज पेज पर आपकी स्ट्रीक के पास एक छोटा गोल पौधा है। हर सक्रिय दिन से वह बढ़ता है।",
        transcript: "आज पेज पर अपनी स्ट्रीक के बगल में पौधा देखें। आराम के दिनों में पौधा कभी मुरझाता या घटता नहीं।",
      },
      exercise_companion: {
        title: "व्यायाम साथी कैसे खोलें",
        body: "नीचे सीखें दबाएँ और डेमो व्यायाम देखें। ये पूर्वावलोकन अभी समीक्षा के लिए हैं।",
        transcript: "सीखें खोलें और कोई भी व्यायाम चुनकर शुरू, रोकें और दोहराएँ बटन इस्तेमाल करें। डेमो से अपने आप एंट्री नहीं बनती।",
      },
    },
  },
  kn: {
    heading: "ಕದಮ್ ಬಳಸಲು ಕಲಿಯಿರಿ",
    subheading: "ಕದಮ್ ಅನ್ನು ಸುಲಭವಾಗಿ ಬಳಸಲು ಚಿಕ್ಕ ಮಾರ್ಗದರ್ಶಿಗಳು.",
    openBtn: "ಕದಮ್ ಬಳಸಲು ಕಲಿಯಿರಿ",
    backBtn: "ಸೆಟ್ಟಿಂಗ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
    textOnlyBadge: "ಪಠ್ಯ ಮಾರ್ಗದರ್ಶಿ",
    demoBadge: "ಡೆಮೊ",
    transcriptLabel: "ಪಠ್ಯ",
    noMediaNote: "ಆಡಿಯೋ ಮತ್ತು ವಿಡಿಯೋ ಇನ್ನೂ ಸೇರಿಸಲಾಗಿಲ್ಲ. ಕೆಳಗಿನ ಮಾರ್ಗದರ್ಶಿ ಓದಿ.",
    topics: {
      how_to_use: { title: "ಕದಮ್ ಬಳಸುವುದು ಹೇಗೆ", body: "ಕೆಳಗಿನ ಮೂರು ಟ್ಯಾಬ್‌ಗಳನ್ನು ಬಳಸಿ: ಇಂದು, ಗುಂಪುಗಳು ಮತ್ತು ಕಲಿಯಿರಿ.", transcript: "ಇಂದು, ಗುಂಪುಗಳು ಮತ್ತು ಕಲಿಯಿರಿ ಟ್ಯಾಬ್‌ಗಳ ಮೂಲಕ ಸುಲಭವಾಗಿ ನ್ಯಾವಿಗೇಟ್ ಮಾಡಿ." },
      log_activity: { title: "ದೈನಂದಿನ ಚಟುವಟಿಕೆ ದಾಖಲಿಸುವುದು ಹೇಗೆ", body: "ಇಂದು ಪುಟದಲ್ಲಿ ಚಟುವಟಿಕೆ ಆರಿಸಿ ದಾಖಲಿಸಿ ಅಥವಾ ಟೈಮರ್ ಶುರು ಮಾಡಿ.", transcript: "ನಡಿಗೆ ಅಥವಾ ಯೋಗ ಆಯ್ಕೆಮಾಡಿ ದಾಖಲಿಸಿ. ತಪ್ಪಾದರೆ ರದ್ದು ಮಾಡಬಹುದು." },
      kadam_saathi: { title: "ಕದಮ್ ಸಾಥಿ ಬಳಸುವುದು ಹೇಗೆ", body: "ಮಾತನಾಡಿ ಬಟನ್ ಒತ್ತಿ ಪುಟ ಬದಲಿಸಿ ಅಥವಾ ಚಟುವಟಿಕೆ ದಾಖಲಿಸಿ.", transcript: "ಉಳಿಸುವ ಮೊದಲು ಕದಮ್ ಯಾವಾಗಲೂ ದೃಢೀಕರಣ ಕೇಳುತ್ತದೆ." },
      find_groups: { title: "ಗುಂಪುಗಳನ್ನು ಹುಡುಕುವುದು ಹೇಗೆ", body: "ಗುಂಪುಗಳು ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಸ್ಥಳೀಯ ಡೆಮೊ ಗುಂಪುಗಳನ್ನು ನೋಡಿ.", transcript: "ಗುಂಪು ತೆರೆದು ಸೇರಲು ವಿನಂತಿಸಿ. ಈಗ ಇವು ಸ್ಥಳೀಯ ಡೆಮೊಗಳು." },
      group_message: { title: "ಗುಂಪಿನಲ್ಲಿ ಸಂದೇಶ ಕಳುಹಿಸುವುದು ಹೇಗೆ", body: "ಚರ್ಚೆ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಸಂದೇಶ ಬರೆದು ಕಳುಹಿಸಿ (ಸ್ಥಳೀಯ ಡೆಮೊ).", transcript: "ಸ್ವಯಂಚಾಲಿತ ಅನುವಾದ ಬಳಸಿದರೂ ಮೂಲ ಸಂದೇಶ ನೋಡಬಹುದು." },
      virtual_plant: { title: "ಗಿಡವನ್ನು ನೋಡುವುದು ಹೇಗೆ", body: "ಇಂದು ಪುಟದಲ್ಲಿ ಸ್ಟ್ರೀಕ್ ಪಕ್ಕ ನಿಮ್ಮ ಚಿಕ್ಕ ಗಿಡ ಇರುತ್ತದೆ.", transcript: "ಪ್ರತಿ ಸಕ್ರಿಯ ದಿನವೂ ಗಿಡ ಬೆಳೆಯುತ್ತದೆ." },
      exercise_companion: { title: "ವ್ಯಾಯಾಮ ಸಂಗಾತಿ ತೆರೆಯುವುದು ಹೇಗೆ", body: "ಕೆಳಗಿನ ಕಲಿಯಿರಿ ಟ್ಯಾಬ್ ಒತ್ತಿ ಡೆಮೊ ವ್ಯಾಯಾಮಗಳನ್ನು ನೋಡಿ.", transcript: "ಡೆಮೊ ಪೂರ್ವವೀಕ್ಷಣೆಗಳು ತಾವಾಗಿಯೇ ಚಟುವಟಿಕೆಯನ್ನು ದಾಖಲಿಸುವುದಿಲ್ಲ." },
    },
  },
  bn: {
    heading: "কদম ব্যবহার করতে শিখুন",
    subheading: "কদম সহজে ব্যবহার করার জন্য ছোট গাইড।",
    openBtn: "কদম ব্যবহার করতে শিখুন",
    backBtn: "সেটিংসে ফিরুন",
    textOnlyBadge: "লিখিত গাইড",
    demoBadge: "ডেমো",
    transcriptLabel: "বিবরণ",
    noMediaNote: "অডিও ও ভিডিও এখনও যোগ হয়নি। নিচের লেখা পড়ুন।",
    topics: {
      how_to_use: { title: "কদম কীভাবে ব্যবহার করবেন", body: "নিচে তিনটি ট্যাব আছে: আজ, গোষ্ঠী ও শিখুন।", transcript: "আপনার ডায়েরি এই ফোনেই সংরক্ষিত থাকে।" },
      log_activity: { title: "দৈনিক কাজ কীভাবে নথিভুক্ত করবেন", body: "আজ পাতায় হাঁটা বা যোগব্যায়াম বেছে নিন অথবা টাইমার চালু করুন।", transcript: "ভুল হলে সহজেই আগের এন্ট্রি মুছতে পারবেন।" },
      kadam_saathi: { title: "কদম সাথী কীভাবে ব্যবহার করবেন", body: "বলুন বোতামে ট্যাপ করে নির্দেশ দিন। সেভ করার আগে অনুমতি নেবে।", transcript: "হোম খোলো বা আমি ২০ মিনিট হেঁটেছি বলুন।" },
      find_groups: { title: "দল কীভাবে খুঁজবেন", body: "গোষ্ঠী পাতায় গিয়ে নমুনা দল দেখুন এবং যোগ দেওয়ার অনুরোধ পাঠান।", transcript: "এখন এগুলি কেবল লোকাল ডেমো।" },
      group_message: { title: "দলে বার্তা কীভাবে পাঠাবেন", body: "আলোচনা ট্যাবে বার্তা লিখে পাঠান (লোকাল ডেমো)।", transcript: "অনুবাদ চালু করলেও মূল বার্তা দেখতে পারবেন।" },
      virtual_plant: { title: "গাছটি কীভাবে দেখবেন", body: "আজ পাতায় স্ট্রিকের পাশে ছোট গোল গাছটি রয়েছে।", transcript: "প্রতিটি সক্রিয় দিনে গাছটি ধীরে ধীরে বাড়ে।" },
      exercise_companion: { title: "ব্যায়াম সঙ্গী কীভাবে খুলবেন", body: "নিচের শিখুন ট্যাবে গিয়ে ডেমো ব্যায়াম দেখুন।", transcript: "ডেমো ব্যায়াম নিজে থেকে কোনো এন্ট্রি তৈরি করে না।" },
    },
  },
  ta: {
    heading: "கதம் பயன்படுத்தக் கற்றுக்கொள்ளுங்கள்",
    subheading: "கதம் செயலியை எளிதாகப் பயன்படுத்த சிறு வழிகாட்டிகள்.",
    openBtn: "கதம் பயன்படுத்தக் கற்றுக்கொள்ளுங்கள்",
    backBtn: "அமைப்புகளுக்குத் திரும்பு",
    textOnlyBadge: "எழுத்து வழிகாட்டி",
    demoBadge: "டெமோ",
    transcriptLabel: "உரை",
    noMediaNote: "ஒலி மற்றும் வீடியோ இன்னும் சேர்க்கப்படவில்லை.",
    topics: {
      how_to_use: { title: "கதம் பயன்படுத்துவது எப்படி", body: "கீழே இன்று, குழுக்கள், கற்றுக்கொள்ள ஆகிய மூன்று தாவல்கள் உள்ளன.", transcript: "உங்கள் பதிவுகள் இந்தச் சாதனத்தில் மட்டுமே சேமிக்கப்படும்." },
      log_activity: { title: "செயல்பாட்டைப் பதிவு செய்வது எப்படி", body: "இன்று பக்கத்தில் நடை அல்லது யோகாவைத் தேர்ந்தெடுத்து பதிவு செய்யவும்.", transcript: "தேவைப்பட்டால் கடைசி பதிவைத் திரும்பப் பெறலாம்." },
      kadam_saathi: { title: "கதம் சாத்தி பயன்படுத்துவது எப்படி", body: "பேசு பொத்தானை அழுத்தி வழிகாட்டவோ பதிவு செய்யவோ சொல்லுங்கள்.", transcript: "சேமிக்கும் முன் கதம் எப்போதும் உறுதிப்படுத்தும்." },
      find_groups: { title: "குழுக்களைக் கண்டறிவது எப்படி", body: "குழுக்கள் பக்கத்தில் டெமோ குழுக்களைப் பார்த்து சேரக் கேளுங்கள்.", transcript: "தற்போது இவை உள்ளூர் டெமோ மட்டுமே." },
      group_message: { title: "குழுச் செய்தி அனுப்புவது எப்படி", body: "விவாதம் தாவலில் செய்தி எழுதி அனுப்புங்கள் (டெமோ).", transcript: "மொழிபெயர்ப்பு மற்றும் மூலச் செய்தி இரண்டையும் பார்க்கலாம்." },
      virtual_plant: { title: "செடியைப் பார்ப்பது எப்படி", body: "இன்று பக்கத்தில் உங்கள் தொடர் நாட்களின் அருகே செடி உள்ளது.", transcript: "ஓய்வு நாட்களில் செடி குறையாது." },
      exercise_companion: { title: "உடற்பயிற்சித் துணையைத் திறப்பது எப்படி", body: "கற்றுக்கொள்ள தாவலில் டெமோ பயிற்சிகளைப் பாருங்கள்.", transcript: "டெமோ பயிற்சிகள் தானாகப் பதிவு செய்யப்படாது." },
    },
  },
  te: {
    heading: "కదమ్ వాడటం నేర్చుకోండి",
    subheading: "కదమ్‌ను సులభంగా ఉపయోగించేందుకు చిన్న మార్గదర్శకాలు.",
    openBtn: "కదమ్ వాడటం నేర్చుకోండి",
    backBtn: "సెట్టింగ్స్‌కు వెళ్ళండి",
    textOnlyBadge: "వచన గైడ్",
    demoBadge: "డెమో",
    transcriptLabel: "పాఠ్యం",
    noMediaNote: "ఆడియో, వీడియో ఇంకా జోడించలేదు.",
    topics: {
      how_to_use: { title: "కదమ్ ఎలా వాడాలి", body: "కింద ఈరోజు, గుంపులు, నేర్చుకోండి అనే మూడు ట్యాబ్‌లు ఉన్నాయి.", transcript: "మీ డైరీ ఈ ఫోన్‌లోనే భద్రంగా ఉంటుంది." },
      log_activity: { title: "రోజువారీ పని ఎలా నమోదు చేయాలి", body: "ఈరోజులో నడక లేదా యోగా ఎంచుకుని నమోదు చేయండి.", transcript: "తప్పు అయితే వెంటనే వెనక్కి తీసుకోవచ్చు." },
      kadam_saathi: { title: "కదమ్ సాథీ ఎలా వాడాలి", body: "మాట్లాడండి నొక్కి నావిగేట్ చేయండి లేదా పని చెప్పండి.", transcript: "సేవ్ చేసే ముందు ఎప్పుడూ అడుగుతుంది." },
      find_groups: { title: "గుంపులు ఎలా వెతకాలి", body: "గుంపులు ట్యాబ్‌లో లోకల్ డెమో గుంపులు చూడండి.", transcript: "చేరడానికి నిర్వాహకుల ఆమోదం అవసరం." },
      group_message: { title: "సందేశం ఎలా పంపాలి", body: "చర్చ ట్యాబ్‌లో సందేశం రాసి పంపండి (డెమో).", transcript: "అనువాదం మరియు అసలు సందేశం చూడవచ్చు." },
      virtual_plant: { title: "మొక్కను ఎలా చూడాలి", body: "ఈరోజు పేజీలో స్ట్రీక్ పక్కన చిన్న మొక్క ఉంటుంది.", transcript: "విశ్రాంతి రోజుల్లో మొక్క తగ్గదు." },
      exercise_companion: { title: "వ్యాయామ సహచరిని ఎలా తెరవాలి", body: "నేర్చుకోండి ట్యాబ్‌లో డెమో వ్యాయామాలు చూడండి.", transcript: "డెమోలు స్వయంగా నమోదు కావు." },
    },
  },
  mr: {
    heading: "कदम कसे वापरावे ते शिका",
    subheading: "कदम सहज वापरण्यासाठी लहान मार्गदर्शक.",
    openBtn: "कदम कसे वापरावे ते शिका",
    backBtn: "सेटिंग्जकडे परत जा",
    textOnlyBadge: "लिखित माहिती",
    demoBadge: "डेमो",
    transcriptLabel: "मजकूर",
    noMediaNote: "ऑडिओ आणि व्हिडिओ अजून जोडलेले नाहीत.",
    topics: {
      how_to_use: { title: "कदम कसे वापरावे", body: "खाली आज, गट आणि शिका असे तीन टॅब आहेत.", transcript: "तुमची डायरी याच फोनमध्ये राहते." },
      log_activity: { title: "दैनंदिन हालचाल कशी नोंदवावी", body: "आज पानावर चालणे किंवा योग निवडून नोंदवा.", transcript: "चुकीची नोंद लगेच परत घेता येते." },
      kadam_saathi: { title: "कदम साथी कसा वापरावा", body: "बोला बटण दाबून मदत घ्या किंवा हालचाल नोंदवा.", transcript: "सेव्ह करण्यापूर्वी कदम नेहमी विचारतो." },
      find_groups: { title: "गट कसे शोधावेत", body: "गट टॅबमध्ये डेमो गट पाहून सामील होण्याची विनंती करा.", transcript: "सध्या हे फक्त लोकल डेमो आहेत." },
      group_message: { title: "गटात संदेश कसा पाठवावा", body: "चर्चा टॅबमध्ये संदेश लिहून पाठवा (डेमो).", transcript: "भाषांतर आणि मूळ संदेश दोन्ही पाहू शकता." },
      virtual_plant: { title: "रोप कसे पहावे", body: "आज पानावर स्ट्रीकच्या बाजूला छोटे गोल रोप आहे.", transcript: "विश्रांतीच्या दिवशी रोप कमी होत नाही." },
      exercise_companion: { title: "व्यायाम साथी कसा उघडावा", body: "शिका टॅबमधून डेमो व्यायाम पहा.", transcript: "डेमो व्यायामांची आपोआप नोंद होत नाही." },
    },
  },
  gu: {
    heading: "કદમ વાપરતાં શીખો",
    subheading: "કદમ સરળતાથી વાપરવા માટે નાના માર્ગદર્શક.",
    openBtn: "કદમ વાપરતાં શીખો",
    backBtn: "સેટિંગ્સ પર પાછા જાઓ",
    textOnlyBadge: "લેખિત માર્ગદર્શિકા",
    demoBadge: "ડેમો",
    transcriptLabel: "લખાણ",
    noMediaNote: "ઓડિયો અને વીડિયો હજી ઉમેરવામાં આવ્યા નથી.",
    topics: {
      how_to_use: { title: "કદમ કેવી રીતે વાપરવું", body: "નીચે આજે, જૂથો અને શીખો એમ ત્રણ ટેબ છે.", transcript: "તમારી ડાયરી આ ફોનમાં જ રહે છે." },
      log_activity: { title: "દૈનિક પ્રવૃત્તિ કેવી રીતે નોંધવી", body: "આજે પર ચાલવું અથવા યોગ પસંદ કરીને નોંધો.", transcript: "ભૂલ થાય તો તરત રદ કરી શકાય છે." },
      kadam_saathi: { title: "કદમ સાથી કેવી રીતે વાપરવું", body: "બોલો બટન દબાવી નેવિગેટ કરો અથવા નોંધો.", transcript: "સેવ કરતાં પહેલાં હંમેશા પૂછવામાં આવશે." },
      find_groups: { title: "જૂથો કેવી રીતે શોધવા", body: "જૂથો ટેબમાં ડેમો જૂથો જુઓ અને વિનંતી કરો.", transcript: "હાલમાં આ લોકલ ડેમો છે." },
      group_message: { title: "જૂથમાં સંદેશ કેવી રીતે મોકલવો", body: "ચર્ચા ટેબમાં સંદેશ લખીને મોકલો (ડેમો).", transcript: "અનુવાદ અને મૂળ સંદેશ બંને જોઈ શકો છો." },
      virtual_plant: { title: "છોડ કેવી રીતે જોવો", body: "આજે પેજ પર સ્ટ્રીકની બાજુમાં છોડ છે.", transcript: "આરામના દિવસે છોડ ઘટતો નથી." },
      exercise_companion: { title: "કસરત સાથી કેવી રીતે ખોલવો", body: "શીખો ટેબમાંથી ડેમો કસરત જુઓ.", transcript: "ડેમોની આપમેળે નોંધ થતી નથી." },
    },
  },
  ml: {
    heading: "കദം ഉപയോഗിക്കാൻ പഠിക്കുക",
    subheading: "കദം എളുപ്പത്തിൽ ഉപയോഗിക്കാനുള്ള ചെറിയ വഴികാട്ടികൾ.",
    openBtn: "കദം ഉപയോഗിക്കാൻ പഠിക്കുക",
    backBtn: "ക്രമീകരണങ്ങളിലേക്ക്",
    textOnlyBadge: "ടെക്സ്റ്റ് ഗൈഡ്",
    demoBadge: "ഡെമോ",
    transcriptLabel: "വിവരണം",
    noMediaNote: "ഓഡിയോ, വീഡിയോ പതിപ്പുകൾ ഇതുവരെ ചേർത്തിട്ടില്ല.",
    topics: {
      how_to_use: { title: "കദം എങ്ങനെ ഉപയോഗിക്കാം", body: "താഴെ ഇന്ന്, കൂട്ടായ്മകൾ, പഠിക്കുക എന്നീ മൂന്ന് ടാബുകളുണ്ട്.", transcript: "നിങ്ങളുടെ വിവരങ്ങൾ ഈ ഫോണിൽ തന്നെ സൂക്ഷിക്കുന്നു." },
      log_activity: { title: "പ്രവർത്തനം എങ്ങനെ രേഖപ്പെടുത്താം", body: "ഇന്ന് പേജിൽ നടത്തം അല്ലെങ്കിൽ യോഗ തിരഞ്ഞെടുത്ത് രേഖപ്പെടുത്തുക.", transcript: "തെറ്റായാൽ ഉടൻ തിരുത്താം." },
      kadam_saathi: { title: "കദം സാത്തി എങ്ങനെ ഉപയോഗിക്കാം", body: "സംസാരിക്കൂ ബട്ടൺ അമർത്തി നിർദ്ദേശം നൽകാം.", transcript: "സേവ് ചെയ്യുന്നതിന് മുമ്പ് എപ്പോഴും സ്ഥിരീകരണം ചോദിക്കും." },
      find_groups: { title: "കൂട്ടായ്മകൾ എങ്ങനെ കണ്ടെത്താം", body: "കൂട്ടായ്മകൾ ടാബിൽ ഡെമോ കൂട്ടായ്മകൾ കാണുക.", transcript: "നിലവിൽ ഇത് ലോക്കൽ ഡെമോ മാത്രമാണ്." },
      group_message: { title: "സന്ദേശം എങ്ങനെ അയയ്ക്കാം", body: "ചർച്ച ടാബിൽ സന്ദേശം എഴുതി അയയ്ക്കുക (ഡെമോ).", transcript: "വിവർത്തനവും യഥാർത്ഥ സന്ദേശവും കാണാം." },
      virtual_plant: { title: "ചെടി എങ്ങനെ കാണാം", body: "ഇന്ന് പേജിൽ സ്ട്രീക്കിന് അരികിൽ ചെടി കാണാം.", transcript: "വിശ്രമ ദിവസങ്ങളിൽ ചെടി ചെറുതാകില്ല." },
      exercise_companion: { title: "വ്യായാമ കൂട്ടാളി എങ്ങനെ തുറക്കാം", body: "പഠിക്കുക ടാബിൽ ഡെമോ വ്യായാമങ്ങൾ കാണുക.", transcript: "ഡെമോ വ്യായാമങ്ങൾ സ്വയം രേഖപ്പെടുത്തുന്നില്ല." },
    },
  },
  pa: {
    heading: "ਕਦਮ ਵਰਤਣਾ ਸਿੱਖੋ",
    subheading: "ਕਦਮ ਨੂੰ ਆਸਾਨੀ ਨਾਲ ਵਰਤਣ ਲਈ ਛੋਟੇ ਗਾਈਡ।",
    openBtn: "ਕਦਮ ਵਰਤਣਾ ਸਿੱਖੋ",
    backBtn: "ਸੈਟਿੰਗਾਂ 'ਤੇ ਵਾਪਸ",
    textOnlyBadge: "ਲਿਖਤੀ ਗਾਈਡ",
    demoBadge: "ਡੈਮੋ",
    transcriptLabel: "ਵੇਰਵਾ",
    noMediaNote: "ਆਡੀਓ ਅਤੇ ਵੀਡੀਓ ਹਜੇ ਸ਼ਾਮਲ ਨਹੀਂ ਕੀਤੇ ਗਏ।",
    topics: {
      how_to_use: { title: "ਕਦਮ ਕਿਵੇਂ ਵਰਤੀਏ", body: "ਹੇਠਾਂ ਅੱਜ, ਸਮੂਹ ਅਤੇ ਸਿੱਖੋ ਤਿੰਨ ਟੈਬ ਹਨ।", transcript: "ਤੁਹਾਡੀ ਡਾਇਰੀ ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਹੀ ਰਹਿੰਦੀ ਹੈ।" },
      log_activity: { title: "ਗਤੀਵਿਧੀ ਕਿਵੇਂ ਦਰਜ ਕਰੀਏ", body: "ਅੱਜ ਪੰਨੇ 'ਤੇ ਸੈਰ ਜਾਂ ਯੋਗ ਚੁਣ ਕੇ ਦਰਜ ਕਰੋ।", transcript: "ਗ਼ਲਤ ਐਂਟਰੀ ਤੁਰੰਤ ਵਾਪਸ ਲਈ ਜਾ ਸਕਦੀ ਹੈ।" },
      kadam_saathi: { title: "ਕਦਮ ਸਾਥੀ ਕਿਵੇਂ ਵਰਤੀਏ", body: "ਬੋਲੋ ਬਟਨ ਦਬਾ ਕੇ ਨੈਵੀਗੇਟ ਕਰੋ ਜਾਂ ਦਰਜ ਕਰੋ।", transcript: "ਸੇਵ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਹਮੇਸ਼ਾ ਪੁੱਛਿਆ ਜਾਵੇਗਾ।" },
      find_groups: { title: "ਸਮੂਹ ਕਿਵੇਂ ਲੱਭੀਏ", body: "ਸਮੂਹ ਟੈਬ ਵਿੱਚ ਡੈਮੋ ਸਮੂਹ ਦੇਖ ਕੇ ਬੇਨਤੀ ਕਰੋ।", transcript: "ਇਹ ਹੁਣ ਸਿਰਫ਼ ਲੋਕਲ ਡੈਮੋ ਹੈ।" },
      group_message: { title: "ਸੁਨੇਹਾ ਕਿਵੇਂ ਭੇਜੀਏ", body: "ਚਰਚਾ ਟੈਬ ਵਿੱਚ ਸੁਨੇਹਾ ਲਿਖ ਕੇ ਭੇਜੋ (ਡੈਮੋ)।", transcript: "ਅਨੁਵਾਦ ਅਤੇ ਅਸਲ ਸੁਨੇਹਾ ਦੋਵੇਂ ਦੇਖ ਸਕਦੇ ਹੋ।" },
      virtual_plant: { title: "ਪੌਦਾ ਕਿਵੇਂ ਦੇਖੀਏ", body: "ਅੱਜ ਪੰਨੇ 'ਤੇ ਸਟ੍ਰੀਕ ਦੇ ਕੋਲ ਛੋਟਾ ਪੌਦਾ ਹੈ।", transcript: "ਆਰਾਮ ਦੇ ਦਿਨਾਂ ਵਿੱਚ ਪੌਦਾ ਘਟਦਾ ਨਹੀਂ।" },
      exercise_companion: { title: "ਕਸਰਤ ਸਾਥੀ ਕਿਵੇਂ ਖੋਲ੍ਹੀਏ", body: "ਸਿੱਖੋ ਟੈਬ ਵਿੱਚ ਡੈਮੋ ਕਸਰਤਾਂ ਦੇਖੋ।", transcript: "ਡੈਮੋ ਆਪਣੇ ਆਪ ਦਰਜ ਨਹੀਂ ਹੁੰਦੇ।" },
    },
  },
  or: {
    heading: "କଦମ ବ୍ୟବହାର ଶିଖନ୍ତୁ",
    subheading: "କଦମ ସହଜରେ ବ୍ୟବହାର କରିବାକୁ ଛୋଟ ଗାଇଡ୍।",
    openBtn: "କଦମ ବ୍ୟବହାର ଶିଖନ୍ତୁ",
    backBtn: "ସେଟିଂସକୁ ଫେରନ୍ତୁ",
    textOnlyBadge: "ଲିଖିତ ଗାଇଡ୍",
    demoBadge: "ଡେମୋ",
    transcriptLabel: "ଲେଖା",
    noMediaNote: "ଅଡିଓ ଓ ଭିଡିଓ ଏପର୍ଯ୍ୟନ୍ତ ଯୋଡ଼ାଯାଇ ନାହିଁ।",
    topics: {
      how_to_use: { title: "କଦମ କିପରି ବ୍ୟବହାର କରିବେ", body: "ତଳେ ଆଜି, ଦଳ ଏବଂ ଶିଖନ୍ତୁ ତିନୋଟି ଟ୍ୟାବ୍ ଅଛି।", transcript: "ଆପଣଙ୍କ ଡାଏରୀ ଏହି ଫୋନରେ ହିଁ ରହେ।" },
      log_activity: { title: "ଦୈନିକ କାମ କିପରି ଲେଖିବେ", body: "ଆଜି ପୃଷ୍ଠାରେ ଚାଲିବା କିମ୍ବା ଯୋଗ ବାଛି ଲେଖନ୍ତୁ।", transcript: "ଭୁଲ ହେଲେ ତୁରନ୍ତ ଫେରାଇ ପାରିବେ।" },
      kadam_saathi: { title: "କଦମ ସାଥୀ କିପରି ବ୍ୟବହାର କରିବେ", body: "କୁହନ୍ତୁ ବଟନ୍ ଦବାଇ ସାହାଯ୍ୟ ନିଅନ୍ତୁ।", transcript: "ସେଭ୍ କରିବା ପୂର୍ବରୁ ସବୁବେଳେ ପଚାରିବ।" },
      find_groups: { title: "ଦଳ କିପରି ଖୋଜିବେ", body: "ଦଳ ଟ୍ୟାବରେ ଡେମୋ ଦଳ ଦେଖି ଅନୁରୋଧ କରନ୍ତୁ।", transcript: "ଏହା ବର୍ତ୍ତମାନ କେବଳ ଲୋକାଲ ଡେମୋ।" },
      group_message: { title: "ବାର୍ତ୍ତା କିପରି ପଠାଇବେ", body: "ଆଲୋଚନା ଟ୍ୟାବରେ ବାର୍ତ୍ତା ଲେଖି ପଠାନ୍ତୁ (ଡେମୋ)।", transcript: "ଅନୁବାଦ ଓ ମୂଳ ବାର୍ତ୍ତା ଦେଖିପାରିବେ।" },
      virtual_plant: { title: "ଗଛ କିପରି ଦେଖିବେ", body: "ଆଜି ପୃଷ୍ଠାରେ ଷ୍ଟ୍ରିକ୍ ପାଖରେ ଛୋଟ ଗଛ ଅଛି।", transcript: "ବିଶ୍ରାମ ଦିନରେ ଗଛ କମେ ନାହିଁ।" },
      exercise_companion: { title: "ବ୍ୟାୟାମ ସାଥୀ କିପରି ଖୋଲିବେ", body: "ଶିଖନ୍ତୁ ଟ୍ୟାବରେ ଡେମୋ ବ୍ୟାୟାମ ଦେଖନ୍ତୁ।", transcript: "ଡେମୋ ଆପେ ଆପେ ଲେଖାଯାଏ ନାହିଁ।" },
    },
  },
};
