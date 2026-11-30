import type { LangCode } from '../types'
import { MORE_PHRASES } from './phrases.more'

export interface Language {
  code: LangCode
  /** Name in its own script. */
  label: string
  /** English name, for search and the README. */
  english: string
  /** BCP-47 tag for speech recognition. */
  bcp47: string
  /** Voice used to speak replies. Bulbul speaks 11 languages; others borrow the nearest voice. */
  voice: string
  /** Language whose sentences are spoken (the screen always shows the chosen language). */
  speakAs: LangCode
}

const L = (code: LangCode, label: string, english: string, voice: string, speakAs: LangCode = code): Language => ({
  code, label, english, bcp47: `${code}-IN`, voice, speakAs,
})

/**
 * English and all 22 scheduled languages. Speech recognition (Sarvam saaras:v3) covers every one.
 * Spoken replies: Bulbul's own voice for 11; Devanagari-script languages are read by the Hindi
 * voice and Assamese by the Bengali voice; Urdu, Kashmiri and Sindhi show their own script while
 * the Hindi voice speaks the matching Hindi sentence (mutually intelligible when spoken);
 * Manipuri and Santali use English replies until native translations are added.
 */
export const LANGUAGES: Language[] = [
  L('hi', 'हिन्दी', 'Hindi', 'hi-IN'),
  L('en', 'English', 'English', 'en-IN'),
  L('as', 'অসমীয়া', 'Assamese', 'bn-IN'),
  L('bn', 'বাংলা', 'Bengali', 'bn-IN'),
  L('brx', 'बड़ो', 'Bodo', 'hi-IN'),
  L('doi', 'डोगरी', 'Dogri', 'hi-IN'),
  L('gu', 'ગુજરાતી', 'Gujarati', 'gu-IN'),
  L('kn', 'ಕನ್ನಡ', 'Kannada', 'kn-IN'),
  L('ks', 'کٲشُر', 'Kashmiri', 'hi-IN', 'hi'),
  L('kok', 'कोंकणी', 'Konkani', 'hi-IN'),
  L('mai', 'मैथिली', 'Maithili', 'hi-IN'),
  L('ml', 'മലയാളം', 'Malayalam', 'ml-IN'),
  L('mni', 'ꯃꯩꯇꯩꯂꯣꯟ', 'Manipuri', 'en-IN', 'en'),
  L('mr', 'मराठी', 'Marathi', 'mr-IN'),
  L('ne', 'नेपाली', 'Nepali', 'hi-IN'),
  L('od', 'ଓଡ଼ିଆ', 'Odia', 'od-IN'),
  L('pa', 'ਪੰਜਾਬੀ', 'Punjabi', 'pa-IN'),
  L('sa', 'संस्कृतम्', 'Sanskrit', 'hi-IN'),
  L('sat', 'ᱥᱟᱱᱛᱟᱲᱤ', 'Santali', 'en-IN', 'en'),
  L('sd', 'سنڌي', 'Sindhi', 'hi-IN', 'hi'),
  L('ta', 'தமிழ்', 'Tamil', 'ta-IN'),
  L('te', 'తెలుగు', 'Telugu', 'te-IN'),
  L('ur', 'اردو', 'Urdu', 'hi-IN', 'hi'),
]

export function language(code: LangCode): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[1]
}

export function bcp47(code: LangCode): string {
  return language(code).bcp47
}

/** Voice tag for text-to-speech. */
export function voiceTag(code: LangCode): string {
  return language(code).voice
}

/** Language whose sentences are spoken aloud for this screen language. */
export function speechLang(code: LangCode): LangCode {
  return language(code).speakAs
}

/** Right-to-left scripts. */
export function isRtl(code: LangCode): boolean {
  return code === 'ur' || code === 'ks' || code === 'sd'
}

/**
 * Short spoken replies. Clinical terms (FHR, BP, centimetre) stay in English,
 * as nurses speak them. Native-speaker review is recommended before field use.
 */
export interface Phrases {
  admitted: string
  saved: string
  sorry: string
  whichBed: string
  assumeBed: string
  confirmRange: string
  confirmRangeNoSuggest: string
  undone: string
  nothingToUndo: string
  delivered: string
  alert: string
  reminderFhr: string
  reminderDil: string
  noBed: string
  cancelled: string
  listening: string
  followUpDue: string
  askDuration: string
  askDiastolic: string
  skipped: string
  ackDone: string
  ackNone: string
  unacked: string
}

const BASE_PHRASES: Partial<Record<LangCode, Phrases>> = {
  en: {
    admitted: 'Bed {b} admitted, {cm}chart started.',
    saved: 'Bed {b}, {parts}. Saved.',
    sorry: 'Sorry, please repeat.',
    whichBed: 'Which bed?',
    assumeBed: 'Assuming Bed {b}.',
    confirmRange: 'Bed {b}, did you say {heard} or {suggest}?',
    confirmRangeNoSuggest: 'Bed {b}, {field} {heard} looks wrong. Please say it again.',
    undone: 'Last entry removed for Bed {b}.',
    nothingToUndo: 'Nothing to undo.',
    delivered: 'Bed {b} delivered{time}{baby}. Chart closed.',
    alert: 'Alert, Bed {b}: {msg}.',
    reminderFhr: 'Bed {b}, fetal heart check due.',
    reminderDil: 'Bed {b}, vaginal examination due.',
    noBed: 'Bed {b} is not on the chart. Say new patient to admit.',
    cancelled: 'Okay, not saved.',
    listening: 'Listening',
    followUpDue: 'Bed {b}: {items} also due. Say them now, or say skip.',
    askDuration: 'Bed {b}, how long do the contractions last?',
    askDiastolic: 'Bed {b}, BP {sys} by what?',
    skipped: 'Okay, later.',
    ackDone: 'Bed {b} alert acknowledged.',
    ackNone: 'No open alert to acknowledge.',
    unacked: 'Still open, Bed {b}: {msg}. Say Bed {b} dekh liya.',
  },
  hi: {
    admitted: 'बेड {b} भर्ती, {cm}चार्ट शुरू।',
    saved: 'बेड {b}, {parts}। सेव हो गया।',
    sorry: 'माफ़ कीजिए, फिर से बोलिए।',
    whichBed: 'कौन सा बेड?',
    assumeBed: 'बेड {b} मान लिया।',
    confirmRange: 'बेड {b}, आपने {heard} बोला या {suggest}?',
    confirmRangeNoSuggest: 'बेड {b}, {field} {heard} सही नहीं लगता। फिर से बोलिए।',
    undone: 'बेड {b} की आखिरी एंट्री हटा दी।',
    nothingToUndo: 'हटाने के लिए कुछ नहीं है।',
    delivered: 'बेड {b} डिलीवरी{time}{baby}। चार्ट बंद।',
    alert: 'अलर्ट, बेड {b}: {msg}।',
    reminderFhr: 'बेड {b}, धड़कन जाँचने का समय।',
    reminderDil: 'बेड {b}, पी वी जाँच का समय।',
    noBed: 'बेड {b} चार्ट पर नहीं है। भर्ती के लिए न्यू पेशेंट बोलिए।',
    cancelled: 'ठीक है, सेव नहीं किया।',
    listening: 'सुन रही हूँ',
    followUpDue: 'बेड {b}: {items} भी बाकी है। अभी बोलिए, या स्किप बोलिए।',
    askDuration: 'बेड {b}, दर्द कितने सेकंड चलता है?',
    askDiastolic: 'बेड {b}, बीपी {sys} बाय कितना?',
    skipped: 'ठीक है, बाद में।',
    ackDone: 'बेड {b} का अलर्ट देख लिया।',
    ackNone: 'कोई खुला अलर्ट नहीं है।',
    unacked: 'अभी भी खुला है, बेड {b}: {msg}। बेड {b} देख लिया बोलिए।',
  },
  mr: {
    admitted: 'बेड {b} दाखल, {cm}चार्ट सुरू.',
    saved: 'बेड {b}, {parts}. सेव झाले.',
    sorry: 'माफ करा, पुन्हा सांगा.',
    whichBed: 'कोणता बेड?',
    assumeBed: 'बेड {b} धरला.',
    confirmRange: 'बेड {b}, तुम्ही {heard} म्हणालात की {suggest}?',
    confirmRangeNoSuggest: 'बेड {b}, {field} {heard} बरोबर वाटत नाही. पुन्हा सांगा.',
    undone: 'बेड {b} ची शेवटची नोंद काढली.',
    nothingToUndo: 'काढण्यासारखे काही नाही.',
    delivered: 'बेड {b} प्रसूती{time}{baby}. चार्ट बंद.',
    alert: 'अलर्ट, बेड {b}: {msg}.',
    reminderFhr: 'बेड {b}, ठोके तपासण्याची वेळ.',
    reminderDil: 'बेड {b}, पी व्ही तपासणीची वेळ.',
    noBed: 'बेड {b} चार्टवर नाही. दाखल करण्यासाठी न्यू पेशंट म्हणा.',
    cancelled: 'ठीक आहे, सेव केले नाही.',
    listening: 'ऐकत आहे',
    followUpDue: 'बेड {b}: {items} पण बाकी आहे. आता सांगा, किंवा स्किप म्हणा.',
    askDuration: 'बेड {b}, कळा किती सेकंद टिकतात?',
    askDiastolic: 'बेड {b}, बीपी {sys} बाय किती?',
    skipped: 'ठीक आहे, नंतर.',
    ackDone: 'बेड {b} चा अलर्ट पाहिला.',
    ackNone: 'कोणताही उघडा अलर्ट नाही.',
    unacked: 'अजूनही उघडा, बेड {b}: {msg}. बेड {b} पाहिला म्हणा.',
  },
  kn: {
    admitted: 'ಬೆಡ್ {b} ದಾಖಲು, {cm}ಚಾರ್ಟ್ ಶುರು.',
    saved: 'ಬೆಡ್ {b}, {parts}. ಸೇವ್ ಆಯಿತು.',
    sorry: 'ಕ್ಷಮಿಸಿ, ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
    whichBed: 'ಯಾವ ಬೆಡ್?',
    assumeBed: 'ಬೆಡ್ {b} ಎಂದು ತಿಳಿದಿದ್ದೇನೆ.',
    confirmRange: 'ಬೆಡ್ {b}, ನೀವು {heard} ಹೇಳಿದಿರಾ ಅಥವಾ {suggest}?',
    confirmRangeNoSuggest: 'ಬೆಡ್ {b}, {field} {heard} ಸರಿಯಾಗಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
    undone: 'ಬೆಡ್ {b} ಕೊನೆಯ ನಮೂದು ತೆಗೆದುಹಾಕಲಾಗಿದೆ.',
    nothingToUndo: 'ತೆಗೆಯಲು ಏನೂ ಇಲ್ಲ.',
    delivered: 'ಬೆಡ್ {b} ಹೆರಿಗೆ{time}{baby}. ಚಾರ್ಟ್ ಮುಚ್ಚಲಾಗಿದೆ.',
    alert: 'ಎಚ್ಚರಿಕೆ, ಬೆಡ್ {b}: {msg}.',
    reminderFhr: 'ಬೆಡ್ {b}, FHR ಪರೀಕ್ಷೆಯ ಸಮಯ.',
    reminderDil: 'ಬೆಡ್ {b}, PV ಪರೀಕ್ಷೆಯ ಸಮಯ.',
    noBed: 'ಬೆಡ್ {b} ಚಾರ್ಟ್‌ನಲ್ಲಿ ಇಲ್ಲ. ನ್ಯೂ ಪೇಷೆಂಟ್ ಎಂದು ಹೇಳಿ.',
    cancelled: 'ಸರಿ, ಸೇವ್ ಮಾಡಿಲ್ಲ.',
    listening: 'ಕೇಳುತ್ತಿದ್ದೇನೆ',
    followUpDue: 'ಬೆಡ್ {b}: {items} ಕೂಡ ಬಾಕಿ ಇದೆ. ಈಗ ಹೇಳಿ, ಅಥವಾ ಸ್ಕಿಪ್ ಎನ್ನಿ.',
    askDuration: 'ಬೆಡ್ {b}, ನೋವು ಎಷ್ಟು ಸೆಕೆಂಡ್ ಇರುತ್ತದೆ?',
    askDiastolic: 'ಬೆಡ್ {b}, ಬಿಪಿ {sys} ಬೈ ಎಷ್ಟು?',
    skipped: 'ಸರಿ, ನಂತರ.',
    ackDone: 'ಬೆಡ್ {b} ಎಚ್ಚರಿಕೆ ನೋಡಲಾಗಿದೆ.',
    ackNone: 'ಯಾವುದೇ ತೆರೆದ ಎಚ್ಚರಿಕೆ ಇಲ್ಲ.',
    unacked: 'ಇನ್ನೂ ತೆರೆದಿದೆ, ಬೆಡ್ {b}: {msg}.',
  },
  ta: {
    admitted: 'பெட் {b} அனுமதி, {cm}சார்ட் தொடங்கியது.',
    saved: 'பெட் {b}, {parts}. சேவ் ஆனது.',
    sorry: 'மன்னிக்கவும், மீண்டும் சொல்லுங்கள்.',
    whichBed: 'எந்த பெட்?',
    assumeBed: 'பெட் {b} என்று எடுத்துக்கொள்கிறேன்.',
    confirmRange: 'பெட் {b}, நீங்கள் {heard} சொன்னீர்களா அல்லது {suggest}?',
    confirmRangeNoSuggest: 'பெட் {b}, {field} {heard} சரியாக இல்லை. மீண்டும் சொல்லுங்கள்.',
    undone: 'பெட் {b} கடைசி பதிவு நீக்கப்பட்டது.',
    nothingToUndo: 'நீக்க எதுவும் இல்லை.',
    delivered: 'பெட் {b} பிரசவம்{time}{baby}. சார்ட் மூடப்பட்டது.',
    alert: 'எச்சரிக்கை, பெட் {b}: {msg}.',
    reminderFhr: 'பெட் {b}, FHR பார்க்கும் நேரம்.',
    reminderDil: 'பெட் {b}, PV பரிசோதனை நேரம்.',
    noBed: 'பெட் {b} சார்ட்டில் இல்லை. நியூ பேஷண்ட் என்று சொல்லுங்கள்.',
    cancelled: 'சரி, சேவ் செய்யவில்லை.',
    listening: 'கேட்கிறேன்',
    followUpDue: 'பெட் {b}: {items} இன்னும் பாக்கி. இப்போது சொல்லுங்கள், அல்லது ஸ்கிப் என்று சொல்லுங்கள்.',
    askDuration: 'பெட் {b}, வலி எத்தனை வினாடி நீடிக்கிறது?',
    askDiastolic: 'பெட் {b}, பிபி {sys} பை எவ்வளவு?',
    skipped: 'சரி, பிறகு.',
    ackDone: 'பெட் {b} எச்சரிக்கை பார்க்கப்பட்டது.',
    ackNone: 'திறந்த எச்சரிக்கை எதுவும் இல்லை.',
    unacked: 'இன்னும் திறந்துள்ளது, பெட் {b}: {msg}.',
  },
  te: {
    admitted: 'బెడ్ {b} అడ్మిట్, {cm}చార్ట్ మొదలైంది.',
    saved: 'బెడ్ {b}, {parts}. సేవ్ అయింది.',
    sorry: 'క్షమించండి, మళ్ళీ చెప్పండి.',
    whichBed: 'ఏ బెడ్?',
    assumeBed: 'బెడ్ {b} అనుకుంటున్నాను.',
    confirmRange: 'బెడ్ {b}, మీరు {heard} అన్నారా లేక {suggest}?',
    confirmRangeNoSuggest: 'బెడ్ {b}, {field} {heard} సరిగా లేదు. మళ్ళీ చెప్పండి.',
    undone: 'బెడ్ {b} చివరి ఎంట్రీ తీసేశాను.',
    nothingToUndo: 'తీసేయడానికి ఏమీ లేదు.',
    delivered: 'బెడ్ {b} డెలివరీ{time}{baby}. చార్ట్ మూసివేశాం.',
    alert: 'హెచ్చరిక, బెడ్ {b}: {msg}.',
    reminderFhr: 'బెడ్ {b}, FHR చూసే సమయం.',
    reminderDil: 'బెడ్ {b}, PV పరీక్ష సమయం.',
    noBed: 'బెడ్ {b} చార్ట్‌లో లేదు. న్యూ పేషెంట్ అని చెప్పండి.',
    cancelled: 'సరే, సేవ్ చేయలేదు.',
    listening: 'వింటున్నాను',
    followUpDue: 'బెడ్ {b}: {items} కూడా బాకీ ఉంది. ఇప్పుడు చెప్పండి, లేదా స్కిప్ అనండి.',
    askDuration: 'బెడ్ {b}, నొప్పులు ఎన్ని సెకన్లు ఉంటాయి?',
    askDiastolic: 'బెడ్ {b}, బిపి {sys} బై ఎంత?',
    skipped: 'సరే, తర్వాత.',
    ackDone: 'బెడ్ {b} హెచ్చరిక చూశాం.',
    ackNone: 'తెరిచి ఉన్న హెచ్చరిక ఏదీ లేదు.',
    unacked: 'ఇంకా తెరిచి ఉంది, బెడ్ {b}: {msg}.',
  },
  bn: {
    admitted: 'বেড {b} ভর্তি, {cm}চার্ট শুরু।',
    saved: 'বেড {b}, {parts}। সেভ হয়েছে।',
    sorry: 'দুঃখিত, আবার বলুন।',
    whichBed: 'কোন বেড?',
    assumeBed: 'বেড {b} ধরে নিচ্ছি।',
    confirmRange: 'বেড {b}, আপনি কি {heard} বললেন না {suggest}?',
    confirmRangeNoSuggest: 'বেড {b}, {field} {heard} ঠিক মনে হচ্ছে না। আবার বলুন।',
    undone: 'বেড {b} এর শেষ এন্ট্রি মুছে দেওয়া হয়েছে।',
    nothingToUndo: 'মোছার কিছু নেই।',
    delivered: 'বেড {b} প্রসব{time}{baby}। চার্ট বন্ধ।',
    alert: 'সতর্কতা, বেড {b}: {msg}।',
    reminderFhr: 'বেড {b}, FHR দেখার সময়।',
    reminderDil: 'বেড {b}, PV পরীক্ষার সময়।',
    noBed: 'বেড {b} চার্টে নেই। নিউ পেশেন্ট বলুন।',
    cancelled: 'ঠিক আছে, সেভ করা হয়নি।',
    listening: 'শুনছি',
    followUpDue: 'বেড {b}: {items} এখনও বাকি। এখন বলুন, অথবা স্কিপ বলুন।',
    askDuration: 'বেড {b}, ব্যথা কত সেকেন্ড থাকে?',
    askDiastolic: 'বেড {b}, বিপি {sys} বাই কত?',
    skipped: 'ঠিক আছে, পরে।',
    ackDone: 'বেড {b} এর সতর্কতা দেখা হয়েছে।',
    ackNone: 'কোনো খোলা সতর্কতা নেই।',
    unacked: 'এখনও খোলা, বেড {b}: {msg}।',
  },
}

/** Every language with its own phrases; Manipuri and Santali fall back to English. */
export const PHRASES: Partial<Record<LangCode, Phrases>> = { ...BASE_PHRASES, ...(MORE_PHRASES as Partial<Record<LangCode, Phrases>>) }

export function phrase(lang: LangCode, key: keyof Phrases, vars: Record<string, string | number> = {}): string {
  const tpl = PHRASES[lang]?.[key] ?? PHRASES.en![key]
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''))
}

/** A phrase as shown on screen, plus the sentence to speak when the speaking language differs. */
export function phraseReply(lang: LangCode, key: keyof Phrases, vars: Record<string, string | number> = {}): { say: string; speech?: string } {
  const say = phrase(lang, key, vars)
  const spoken = speechLang(lang)
  return spoken === lang ? { say } : { say, speech: phrase(spoken, key, vars) }
}
