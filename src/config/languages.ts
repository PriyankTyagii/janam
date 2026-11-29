import type { LangCode } from '../types'

export const LANGUAGES: { code: LangCode; label: string; bcp47: string }[] = [
  { code: 'hi', label: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'en', label: 'English', bcp47: 'en-IN' },
  { code: 'mr', label: 'मराठी', bcp47: 'mr-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'ta', label: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'te', label: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'bn', label: 'বাংলা', bcp47: 'bn-IN' },
]

export function bcp47(code: LangCode): string {
  return LANGUAGES.find((l) => l.code === code)?.bcp47 ?? 'en-IN'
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
}

export const PHRASES: Record<LangCode, Phrases> = {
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
  },
}

export function phrase(lang: LangCode, key: keyof Phrases, vars: Record<string, string | number> = {}): string {
  const tpl = PHRASES[lang]?.[key] ?? PHRASES.en[key]
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''))
}
