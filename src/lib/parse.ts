/**
 * Rule-based understanding of what the nurse said. Runs on-device with no key.
 * - detectIntent(): what kind of command this is (plain code, never AI)
 * - extractRules(): reading fields from a normalised transcript (used when no LLM key,
 *   and as a fallback when the LLM call fails)
 */
import type { Extraction, FieldKey, Liquor } from '../types'
import { normalizeNumbers } from './numbers'

const B = '(?:^|[\\s,.:;!?])' // boundary that works with Indic scripts
const E = '(?=$|[\\s,.:;!?])'

const WAKE = /^\s*(?:hey\s+|ok\s+|okay\s+)?(?:janam|jaanam|janum|jaanum|janaam|जनम|जानम|जन्म|ಜನಮ್|ஜனம்|జనం|জনম)[\s,.!?]*/i

export function stripWakeWord(text: string): string {
  return text.replace(WAKE, '').trim()
}

export function hasWakeWord(text: string): boolean {
  return /(?:^|\s)(?:janam|jaanam|janum|jaanum|janaam|जनम|जानम|जन्म|ಜನಮ್|ஜனம்|జనం|জনম)(?=$|[\s,.!?])/i.test(text)
}

const NO_WORDS = 'nahi|nahin|nai|no|not|sorry|matlab|i mean|illa|alla|kaadu|kadu|nako|नहीं|नही|नाही|ಇಲ್ಲ|இல்லை|కాదు|না'

/** "140, nahi, 145" -> "145". Returns the cleaned text. */
export function applySelfCorrections(text: string): string {
  const re = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*[,.]?\\s*(?:${NO_WORDS})\\s*[,.]?\\s*(?:(?:${NO_WORDS})\\s*[,.]?\\s*)?(\\d+(?:\\.\\d+)?)`, 'g')
  let prev = ''
  let out = text
  while (prev !== out) {
    prev = out
    out = out.replace(re, '$2')
  }
  return out
}

export type Intent =
  | 'ack'
  | 'yes'
  | 'no'
  | 'undo'
  | 'handover'
  | 'report'
  | 'new_patient'
  | 'delivered'
  | 'read'
  | 'reading'

const YES = new RegExp(`${B}(?:haan|haa|han|ha|hanji|haanji|yes|yeah|yep|ho|hoy|aamaa|aama|amam|avunu|haudu|houdu|howdu|ji|sahi|correct|right|theek|ok|okay|हाँ|हां|हा|हो|जी|सही|ಹೌದು|ஆமா|ஆம்|అవును|হ্যাঁ|হ্যা)${E}`, 'i')
const NO = new RegExp(`${B}(?:${NO_WORDS})${E}`, 'i')
const ACK = new RegExp(`${B}(?:dekh liya|dekh li|dekha hai|dekh lia|acknowledge\\w*|acknowledged|ack|noted|seen it|got it|attending|aa rahi hu|aa rahi hoon|देख लिया|देख ली|पाहिला|ನೋಡಿದೆ|பார்த்தேன்|చూశాను|দেখেছি)${E}`, 'i')
const UNDO = new RegExp(`${B}(?:undo|galat|galath|ghalat|गलत|चूक|chuk|wrong entry|delete last|remove last|cancel last|hatao|हटाओ|mita do|tappu|ತಪ್ಪು|தவறு|తప్పు|ভুল)`, 'i')
const REPORT = new RegExp(`${B}(?:report|shift report|रिपोर्ट)${E}`, 'i')
const HANDOVER = new RegExp(`${B}(?:handover|hand over|hand-over|हैंडओवर|summary|सारांश)`, 'i')
const NEW_PATIENT = new RegExp(`${B}(?:new patient|new admission|naya patient|nayi patient|nai patient|naye patient|new pt|admit|admission|न्यू पेशेंट|नया पेशेंट|नई पेशेंट|नया मरीज|bharti|bharati|भर्ती|दाखल|ನ್ಯೂ ಪೇಷೆಂಟ್|நியூ பேஷண்ட்|న్యూ పేషెంట్|নিউ পেশেন্ট)`, 'i')
const DELIVERED = new RegExp(`${B}(?:deliver\\w*|डिलीवरी|डिलिवरी|baby born|born|paida|पैदा|prasav|प्रसव|prasuti|प्रसूती|ಹೆರಿಗೆ|பிரசவம்|డెలివరీ|প্রসব)`, 'i')
const READ = new RegExp(`${B}(?:read|padho|padhiye|padhna|पढ़ो|पढ़िए|batao|bataiye|बताओ|बताइए|sunao|सुनाओ|status|वाचा|ಓದಿ|படி|చదువు|পড়ো)${E}`, 'i')

/** Decide intent. `pendingConfirm` is true when the app is waiting for a yes/no answer. */
export function detectIntent(text: string, pendingConfirm = false): Intent {
  const t = text.toLowerCase()
  if (pendingConfirm) {
    if (YES.test(t)) return 'yes'
    if (NO.test(t) && !/\d/.test(t)) return 'no'
  }
  if (ACK.test(t)) return 'ack'
  if (UNDO.test(t)) return 'undo'
  if (HANDOVER.test(t)) return 'handover'
  if (REPORT.test(t)) return 'report'
  if (NEW_PATIENT.test(t)) return 'new_patient'
  if (DELIVERED.test(t)) return 'delivered'
  if (READ.test(t)) return 'read'
  return 'reading'
}

const BED_RE = /(?:^|[\s,.،])(?:bed|bedd|beds|bead|बेड|बेड़|ಬೆಡ್|பெட்|బెడ్|বেড|બેડ|ബെഡ്|ਬੈੱਡ|ਬੈਡ|ବେଡ୍|ବେଡ|بیڈ|بيڊ|ᱵᱮᱰ|palang|पलंग|cot|khaat)\s*(?:no\.?|number|nambar|नंबर|नम्बर|#)?\s*(\d{1,3})(?!\d)/i
const BED_REVERSE_RE = /(?:^|[\s,.])(\d{1,3})\s*(?:number|नंबर)?\s*(?:bed|बेड)(?=$|[\s,.:;!?])/i

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  pehla: 1, pahla: 1, pehle: 1, doosra: 2, dusra: 2, doosre: 2, teesra: 3, tisra: 3, teesre: 3, chautha: 4, chauthe: 4,
}
const ORDINAL_RE = new RegExp(`(?:^|\\s)(${Object.keys(ORDINALS).join('|')})\\s+(?:number\\s+)?(?:bed|बेड)(?=$|[\\s,.:;!?])`, 'i')

export function extractBed(text: string): number | null {
  const m = text.match(BED_RE) ?? text.match(BED_REVERSE_RE)
  if (m) return Number(m[1])
  const o = text.match(ORDINAL_RE)
  return o ? ORDINALS[o[1].toLowerCase()] : null
}

function removeBed(text: string): string {
  return text.replace(BED_RE, ' ').replace(BED_REVERSE_RE, ' ').replace(ORDINAL_RE, ' ')
}

/** Speech recognisers often split "one forty" into "1 40". Rejoin, but only right after a vital-sign word. */
function joinSplitHundreds(text: string): string {
  return text.replace(
    /((?:fhr|heart rate|heartbeat|dhadkan|धड़कन|pulse|nadi|bp|blood pressure|बीपी)\s*(?:is|hai|:)?\s*)([12])\s+(\d{2})(?!\d)/gi,
    '$1$2$3',
  )
}

const NUM = '(\\d+(?:\\.\\d+)?)'
const SEP = '\\s*(?:is|hai|h|:|=|-|of|rate|ka|ki)?\\s*'

function lastMatch(text: string, re: RegExp): RegExpMatchArray | null {
  const all = [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))]
  return all.length ? all[all.length - 1] : null
}

function num(m: RegExpMatchArray | null, group = 1): number | null {
  if (!m) return null
  const v = Number(m[group])
  return Number.isFinite(v) ? v : null
}

const CM_WORDS = 'cm|cms|centimet\\w*|centi|sentimet\\w*|santimet\\w*|सेंटीमीटर|सेंटी मीटर|सेमी|सेंटी|ಸೆಂಟಿಮೀಟರ್|ಸೆಂ\\.?ಮೀ|சென்டிமீட்டர்|செ\\.?மீ|సెంటీమీటర్|సెం\\.?మీ|সেন্টিমিটার|সেমি'
const DIL_WORDS = 'dilatation|dilation|dilated|dilate|os|cervix|cervical|फैलाव|khula|khuli|खुला|खुली|vagina\\w* exam\\w*|pv'
const FHR_WORDS = 'fhr|f h r|fetal heart(?: rate)?|foetal heart(?: rate)?|baby heart(?: rate)?|baby ki dhadkan|bachche ki dhadkan|bacche ki dhadkan|heart rate|heartbeat|heart beat|fhs|dhadkan|dhadakan|dhadkane|धड़कन|धडकन|ठोके|thoke|ಹೃದಯ ಬಡಿತ|ಹಾರ್ಟ್ ರೇಟ್|இதயத் துடிப்பு|இதய துடிப்பு|హార్ట్ రేట్|గుండె చప్పుడు|হার্ট রেট|হৃদস্পন্দন'
const CTX_WORDS = 'contractions?|contraction|sankuchan|संकुचन|कॉन्ट्रैक्शन|dard|दर्द|pains?|kalla|ಕಾಂಟ್ರಾಕ್ಷನ್|சுருக்கம்|கான்ட்ராக்ஷன்|కాంట్రాక్షన్|সংকোচন'
const SEC_WORDS = 'sec|secs|second|seconds|सेकंड|सेकेंड|ಸೆಕೆಂಡ್|வினாடி|సెకన్లు|সেকেন্ড'
const BP_WORDS = 'bp|b p|b\\.p\\.?|blood pressure|बीपी|बी पी|ಬಿಪಿ|பிபி|బిపి|বিপি'
const BY_WORDS = '\\/|by|over|upon|bai|बाय|ಬೈ|பை|బై|বাই|on'
const PULSE_WORDS = 'pulse|pr|nadi|naadi|nabz|nabj|नाड़ी|नाडी|नब्ज|नब्ज़|पल्स|ನಾಡಿ|பல்ஸ்|நாடி|పల్స్|నాడి|পালস|নাড়ি'
const TEMP_WORDS = 'temp\\w*|bukhar|bukhaar|बुखार|tapman|tapmaan|तापमान|टेम्परेचर|ಜ್ವರ|ಟೆಂಪರೇಚರ್|காய்ச்சல்|வெப்பநிலை|జ్వరం|ఉష్ణోగ్రత|জ্বর|তাপমাত্রা'

/** Extract reading fields from a transcript using plain patterns. */
export function extractRules(transcript: string): Extraction {
  const normalised = joinSplitHundreds(applySelfCorrections(normalizeNumbers(transcript)))
  const bed = extractBed(normalised)
  let t = ` ${removeBed(normalised)} `
  const low: FieldKey[] = []

  // Blood pressure first (so its numbers are not mistaken for other fields).
  let bpSys: number | null = null
  let bpDia: number | null = null
  const bp =
    lastMatch(t, new RegExp(`(?:${BP_WORDS})${SEP}(\\d{2,3})\\s*(?:${BY_WORDS})?\\s*(\\d{2,3})`, 'i')) ??
    lastMatch(t, new RegExp(`(\\d{2,3})\\s*(?:${BY_WORDS})\\s*(\\d{2,3})`, 'i'))
  if (bp) {
    bpSys = num(bp, 1)
    bpDia = num(bp, 2)
    t = t.replace(bp[0], ' ')
  } else {
    // "BP 130" on its own: the systolic. The engine then asks "130 by what?"
    const sysOnly = lastMatch(t, new RegExp(`(?:${BP_WORDS})${SEP}(\\d{2,3})(?!\\s*(?:${BY_WORDS})?\\s*\\d)`, 'i'))
    if (sysOnly) {
      bpSys = num(sysOnly, 1)
      t = t.replace(sysOnly[0], ' ')
    }
  }

  // Temperature (°F converted to °C).
  let temp: number | null = null
  const tm = lastMatch(t, new RegExp(`(?:${TEMP_WORDS})${SEP}${NUM}`, 'i')) ?? lastMatch(t, new RegExp(`${NUM}\\s*(?:degree\\w*|डिग्री|°)`, 'i'))
  if (tm) {
    temp = num(tm)
    if (temp !== null && temp > 45 && temp < 110) {
      temp = Math.round(((temp - 32) * 5) / 9 * 10) / 10
      low.push('temperature_c')
    }
    t = t.replace(tm[0], ' ')
  }

  // Maternal pulse.
  let pulse: number | null = null
  const pm = lastMatch(t, new RegExp(`(?:^|\\s)(?:${PULSE_WORDS})${SEP}${NUM}`, 'i'))
  if (pm) {
    pulse = num(pm)
    t = t.replace(pm[0], ' ')
  }

  // Fetal heart rate.
  let fhr: number | null = null
  const fm =
    lastMatch(t, new RegExp(`(?:${FHR_WORDS})${SEP}${NUM}`, 'i')) ??
    lastMatch(t, new RegExp(`${NUM}\\s*(?:bpm|beats|${FHR_WORDS})`, 'i'))
  if (fm) {
    fhr = num(fm)
    t = t.replace(fm[0], ' ')
  }

  // Contraction duration in seconds.
  let dur: number | null = null
  const dm = lastMatch(t, new RegExp(`${NUM}\\s*(?:${SEC_WORDS})`, 'i'))
  if (dm) {
    dur = num(dm)
    t = t.replace(dm[0], ' ')
  }

  // Contractions per 10 minutes ("das minute mein teen contraction", "3 contractions in 10 min").
  t = t.replace(/(?:in|per|mein|me|में|mai)?\s*10\s*(?:min\w*|मिनट|ನಿಮಿಷ\w*|நிமிட\w*|నిమిష\w*|মিনিট\w*)\s*(?:mein|me|में|mai|in|me)?/gi, ' ')
  let ctx: number | null = null
  const cm1 = lastMatch(t, new RegExp(`${NUM}\\s*(?:${CTX_WORDS})`, 'i')) ?? lastMatch(t, new RegExp(`(?:${CTX_WORDS})${SEP}${NUM}`, 'i'))
  if (cm1) {
    ctx = num(cm1)
    t = t.replace(cm1[0], ' ')
  }

  // Cervical dilation.
  let dil: number | null = null
  if (/(?:fully dilated|full dilat\w*|full os|poora khula|pura khula|पूरा खुला|fully)/i.test(t)) dil = 10
  const dl =
    lastMatch(t, new RegExp(`${NUM}\\s*(?:${CM_WORDS})`, 'i')) ??
    lastMatch(t, new RegExp(`(?:${DIL_WORDS})${SEP}${NUM}`, 'i'))
  if (dl) dil = num(dl)

  // Liquor.
  let liquor: Liquor | null = null
  if (/meconium|mekonium|मेकोनियम|मिकोनियम|green liquor|hara pani|हरा पानी|thick green/i.test(t)) liquor = 'meconium'
  else if (/(?:blood[\s-]?stained|bloody liquor|khoon|खून|liquor blood)/i.test(t)) liquor = 'blood'
  else if (/(?:clear|saaf|साफ)\s*(?:liquor|pani|पानी)?|liquor\s*clear/i.test(t)) liquor = 'clear'

  // Free-text notes after "note".
  const nm = normalised.match(/(?:^|\s)(?:notes?|नोट)\s*[:,-]?\s*(.+)$/i)
  const notes = nm ? nm[1].trim() : null

  return {
    bed,
    cervical_dilation_cm: dil,
    fhr_bpm: fhr,
    contractions_per_10min: ctx,
    contraction_duration_sec: dur,
    maternal_pulse: pulse,
    bp_systolic: bpSys,
    bp_diastolic: bpDia,
    temperature_c: temp,
    liquor,
    notes,
    low_confidence_fields: low,
  }
}

export function hasAnyReading(x: Partial<Extraction>): boolean {
  return (
    [
      x.cervical_dilation_cm,
      x.fhr_bpm,
      x.contractions_per_10min,
      x.contraction_duration_sec,
      x.maternal_pulse,
      x.bp_systolic,
      x.bp_diastolic,
      x.temperature_c,
      x.liquor,
      x.notes,
    ].some((v) => v !== null && v !== undefined)
  )
}

/** Parse "Bed 1 delivered, 3:40, baby girl, cried at birth". */
export function extractDelivery(transcript: string): {
  timeLabel: string | null
  sex: 'girl' | 'boy' | null
  cried: boolean | null
} {
  const t = normalizeNumbers(transcript)
  const withoutBed = removeBed(t)
  let timeLabel: string | null = null
  const colon = withoutBed.match(/(\d{1,2})[:.](\d{2})/)
  const spaced = withoutBed.match(/(?:at|par|पर|baje|बजे)?\s*(\d{1,2})\s+(?:baj\w*\s+)?(\d{2})(?:\s|$)/)
  const compact = withoutBed.match(/(?:at|par|पर)?\s(\d{3,4})(?:\s|$)/)
  if (colon) timeLabel = `${colon[1]}:${colon[2]}`
  else if (spaced && Number(spaced[2]) < 60) timeLabel = `${spaced[1]}:${spaced[2]}`
  else if (compact) {
    const n = Number(compact[1])
    if (n % 100 < 60 && n / 100 <= 23) timeLabel = `${Math.floor(n / 100)}:${String(n % 100).padStart(2, '0')}`
  }
  let sex: 'girl' | 'boy' | null = null
  if (/girl|ladki|beti|लड़की|बेटी|female|मुलगी|mulgi|ಹೆಣ್ಣು|பெண்|ఆడ|মেয়ে/i.test(t)) sex = 'girl'
  else if (/boy|ladka|beta|लड़का|बेटा|male|मुलगा|mulga|ಗಂಡು|ஆண்|మగ|ছেলে/i.test(t)) sex = 'boy'
  let cried: boolean | null = null
  if (/(?:not cried|did not cry|didn't cry|no cry|nahi roya|nahi royi|नहीं रोया|नहीं रोई)/i.test(t)) cried = false
  else if (/cried|cry|roya|royi|रोया|रोई|रडल|ಅತ್ತ|அழுத|ఏడ్చ|কেঁদে/i.test(t)) cried = true
  return { timeLabel, sex, cried }
}
