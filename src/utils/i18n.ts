import type { LanguageCode } from '../types/health';

export const SUPPORTED_LANGUAGES: Array<{
  code: LanguageCode;
  nativeLabel: string;
  speechLocale: string;
}> = [
  { code: 'English', nativeLabel: 'English', speechLocale: 'en-IN' },
  { code: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
  { code: 'Malayalam', nativeLabel: 'മലയാളം', speechLocale: 'ml-IN' },
  { code: 'Bengali', nativeLabel: 'বাংলা', speechLocale: 'bn-IN' },
  { code: 'Marathi', nativeLabel: 'मराठी', speechLocale: 'mr-IN' },
];

type TranslationKeys = {
  overview: string;
  clinical: string;
  nutritionFitness: string;
  sleepMind: string;
  insightsReports: string;
  familyCare: string;
  assistant: string;
  emergencySos: string;
  voiceAssistant: string;
  healthScore: string;
  hydration: string;
  habits: string;
  wearables: string;
  offlineBanner: string;
  syncingNow: string;
  largeText: string;
  darkMode: string;
  askHeyHealth: string;
};

const DICT: Record<LanguageCode, TranslationKeys> = {
  English: {
    overview: 'Overview',
    clinical: 'Clinical & Scans',
    nutritionFitness: 'Nutrition & Fitness',
    sleepMind: 'Sleep & Mind',
    insightsReports: 'Insights & Reports',
    familyCare: 'Family & Stages',
    assistant: 'AI Assistant',
    emergencySos: 'Emergency SOS',
    voiceAssistant: 'Voice Health',
    healthScore: 'Health Score',
    hydration: 'Hydration',
    habits: 'Daily Habits',
    wearables: 'Wearables',
    offlineBanner: 'Offline Mode — Saved health records remain available and changes will sync automatically.',
    syncingNow: 'Back online — Syncing offline updates...',
    largeText: 'Large Text',
    darkMode: 'Theme',
    askHeyHealth: 'Say "Hey Health" or tap to speak',
  },
  Hindi: {
    overview: 'अवलोकन',
    clinical: 'रिपोर्ट और स्कैन',
    nutritionFitness: 'पोषण और फिटनेस',
    sleepMind: 'नींद और मन',
    insightsReports: 'स्वास्थ्य अंतर्दृष्टि',
    familyCare: 'परिवार देखभाल',
    assistant: 'एआई सहायक',
    emergencySos: 'आपातकालीन SOS',
    voiceAssistant: 'वॉइस हेल्थ',
    healthScore: 'स्वास्थ्य स्कोर',
    hydration: 'जल सेवन',
    habits: 'दैनिक आदतें',
    wearables: 'वियरेबल्स',
    offlineBanner: 'ऑफ़लाइन मोड — सहेजे गए स्वास्थ्य रिकॉर्ड उपलब्ध हैं।',
    syncingNow: 'ऑनलाइन — अपडेट सिंक हो रहे हैं...',
    largeText: 'बड़ा टेक्स्ट',
    darkMode: 'थीम',
    askHeyHealth: '"Hey Health" बोलें या टैप करें',
  },
  Telugu: {
    overview: 'అవలోకనం',
    clinical: 'నివేదికలు & స్కాన్',
    nutritionFitness: 'పోషణ & ఫిట్‌నెస్',
    sleepMind: 'నిద్ర & మనస్సు',
    insightsReports: 'ఆరోగ్య నివేదికలు',
    familyCare: 'కుటుంబ ఆరోగ్యం',
    assistant: 'AI సహాయకుడు',
    emergencySos: 'అత్యవసర SOS',
    voiceAssistant: 'వాయిస్ హెల్త్',
    healthScore: 'హెల్త్ స్కోర్',
    hydration: 'నీటి వినియోగం',
    habits: 'రోజువారీ అలవాట్లు',
    wearables: 'వేరబుల్స్',
    offlineBanner: 'ఆఫ్‌లైన్ మోడ్ — సేవ్ చేసిన ఆరోగ్య రికార్డులు అందుబాటులో ఉన్నాయి.',
    syncingNow: 'ఆన్‌లైన్‌లోకి వచ్చారు — సింక్ అవుతోంది...',
    largeText: 'పెద్ద అక్షరాలు',
    darkMode: 'థీమ్',
    askHeyHealth: '"Hey Health" అని చెప్పండి లేదా నొక్కండి',
  },
  Tamil: {
    overview: 'மேலோட்டம்',
    clinical: 'மருத்துவ அறிக்கைகள்',
    nutritionFitness: 'ஊட்டச்சத்து & உடற்பயிற்சி',
    sleepMind: 'தூக்கம் & மனம்',
    insightsReports: 'ஆரோக்கிய நுண்ணறிவு',
    familyCare: 'குடும்ப நலன்',
    assistant: 'AI உதவியாளர்',
    emergencySos: 'அவசர SOS',
    voiceAssistant: 'குரல் உதவி',
    healthScore: 'நல மதிப்பெண்',
    hydration: 'நீர்ச்சத்து',
    habits: 'தினசரி பழக்கங்கள்',
    wearables: 'சாதனங்கள்',
    offlineBanner: 'ஆஃப்லைன் நிலை — சேமித்த பதிவுகள் தொடர்ந்து கிடைக்கும்.',
    syncingNow: 'இணைப்பு திரும்பியது — ஒத்திசைக்கப்படுகிறது...',
    largeText: 'பெரிய எழுத்து',
    darkMode: 'தீம்',
    askHeyHealth: '"Hey Health" எனப் பேசுங்கள்',
  },
  Kannada: {
    overview: 'ಅವಲೋಕನ',
    clinical: 'ವರದಿಗಳು ಮತ್ತು ಸ್ಕ್ಯಾನ್',
    nutritionFitness: 'ಪೋಷಣೆ ಮತ್ತು ಫಿಟ್ನೆಸ್',
    sleepMind: 'ನಿದ್ರೆ ಮತ್ತು ಮನಸ್ಸು',
    insightsReports: 'ಆರೋಗ್ಯ ಒಳನೋಟ',
    familyCare: 'ಕುಟುಂಬ ಆರೈಕೆ',
    assistant: 'AI ಸಹಾಯಕ',
    emergencySos: 'ತುರ್ತು SOS',
    voiceAssistant: 'ಧ್ವನಿ ಸಹಾಯ',
    healthScore: 'ಆರೋಗ್ಯ ಸ್ಕೋರ್',
    hydration: 'ನೀರಿನ ಸೇವನೆ',
    habits: 'ದೈನಂದಿನ ಅಭ್ಯಾಸ',
    wearables: 'ಸಾಧನಗಳು',
    offlineBanner: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ — ಉಳಿಸಿದ ದಾಖಲೆಗಳು ಲಭ್ಯವಿವೆ.',
    syncingNow: 'ಆನ್‌ಲೈನ್ — ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
    largeText: 'ದೊಡ್ಡ ಅಕ್ಷರ',
    darkMode: 'ಥೀಮ್',
    askHeyHealth: '"Hey Health" ಎಂದು ಹೇಳಿ',
  },
  Malayalam: {
    overview: 'അവലോകനം',
    clinical: 'റിപ്പോർട്ടുകളും സ്കാനും',
    nutritionFitness: 'പോഷണം & ഫിറ്റ്നസ്',
    sleepMind: 'ഉറക്കം & മനസ്സ്',
    insightsReports: 'ആരോഗ്യ റിപ്പോർട്ട്',
    familyCare: 'കുടുംബ പരിചരണം',
    assistant: 'AI സഹായി',
    emergencySos: 'അടിയന്തര SOS',
    voiceAssistant: 'വോയ്സ് ഹെൽത്ത്',
    healthScore: 'ഹെൽത്ത് സ്കോർ',
    hydration: 'ജലാംശം',
    habits: 'ദൈനംദിന ശീലങ്ങൾ',
    wearables: 'വെയറബിൾസ്',
    offlineBanner: 'ഓഫ്‌ലൈൻ മോഡ് — സംരക്ഷിച്ച വിവരങ്ങൾ ലഭ്യമാണ്.',
    syncingNow: 'ഓൺലൈൻ — സിങ്ക് ചെയ്യുന്നു...',
    largeText: 'വലിയ അക്ഷരങ്ങൾ',
    darkMode: 'തീം',
    askHeyHealth: '"Hey Health" എന്ന് പറയുക',
  },
  Bengali: {
    overview: 'সংক্ষিপ্তসার',
    clinical: 'রিপোর্ট ও স্ক্যান',
    nutritionFitness: 'পুষ্টি ও ফিটনেস',
    sleepMind: 'ঘুম ও মন',
    insightsReports: 'স্বাস্থ্য বিশ্লেষণ',
    familyCare: 'পারিবারিক যত্ন',
    assistant: 'AI সহায়ক',
    emergencySos: 'জরুরি SOS',
    voiceAssistant: 'ভয়েস হেলথ',
    healthScore: 'হেলথ স্কোর',
    hydration: 'হাইড্রেশন',
    habits: 'দৈনন্দিন অভ্যাস',
    wearables: 'ওয়্যারেবলস',
    offlineBanner: 'অফলাইন মোড — সংরক্ষিত স্বাস্থ্য তথ্য উপলব্ধ আছে।',
    syncingNow: 'অনলাইন — সিঙ্ক হচ্ছে...',
    largeText: 'বড় লেখা',
    darkMode: 'থিম',
    askHeyHealth: '"Hey Health" বলুন বা ট্যাপ করুন',
  },
  Marathi: {
    overview: 'आढावा',
    clinical: 'अहवाल आणि स्कॅन',
    nutritionFitness: 'पोषण आणि फिटनेस',
    sleepMind: 'झोप आणि मन',
    insightsReports: 'आरोग्य अहवाल',
    familyCare: 'कुटुंब काळजी',
    assistant: 'AI सहाय्यक',
    emergencySos: 'तातडीची SOS',
    voiceAssistant: 'व्हॉइस हेल्थ',
    healthScore: 'आरोग्य गुण',
    hydration: 'पाण्याचे प्रमाण',
    habits: 'दैनंदिन सवयी',
    wearables: 'वेअरेबल्स',
    offlineBanner: 'ऑफलाइन मोड — जतन केलेले आरोग्य रेकॉर्ड उपलब्ध आहेत.',
    syncingNow: 'ऑनलाइन — अपडेट सिंक होत आहेत...',
    largeText: 'मोठा मजकूर',
    darkMode: 'थीम',
    askHeyHealth: '"Hey Health" बोला किंवा टॅप करा',
  },
};

export function t(lang: LanguageCode): TranslationKeys {
  return DICT[lang] ?? DICT.English;
}

export function getSpeechLocale(lang: LanguageCode): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.speechLocale ?? 'en-IN';
}
