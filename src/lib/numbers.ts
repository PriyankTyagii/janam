/**
 * Number normaliser: turns spoken number words in English, Hindi, Marathi,
 * Kannada, Tamil, Telugu and Bengali (romanised or native script) into digits,
 * so the extractor only ever sees "140", never "ek sau chalis" or "nooru nalavattu".
 */

const HINDI_1_99 = [
  'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
  'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'atharah', 'unnis', 'bees',
  'ikkis', 'bais', 'teis', 'chaubis', 'pachchis', 'chhabbis', 'sattais', 'attais', 'untis', 'tees',
  'iktis', 'battis', 'taintis', 'chauntis', 'paintis', 'chhattis', 'saintis', 'adtis', 'untalis', 'chalis',
  'iktalis', 'bayalis', 'taintalis', 'chavalis', 'paintalis', 'chhiyalis', 'saintalis', 'adtalis', 'unchas', 'pachas',
  'ikyavan', 'bavan', 'tirpan', 'chauvan', 'pachpan', 'chhappan', 'sattavan', 'atthavan', 'unsath', 'saath',
  'iksath', 'basath', 'tirsath', 'chausath', 'painsath', 'chhiyasath', 'sarsath', 'adsath', 'unhattar', 'sattar',
  'ikhattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar', 'chhihattar', 'satattar', 'athattar', 'unasi', 'assi',
  'ikyasi', 'bayasi', 'tirasi', 'chaurasi', 'pachasi', 'chhiyasi', 'sattasi', 'athasi', 'navasi', 'nabbe',
  'ikyanve', 'banve', 'tiranve', 'chauranve', 'pachanve', 'chhiyanve', 'sattanve', 'atthanve', 'ninyanve',
]

const ENGLISH: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
}

const EXTRA: Record<string, number> = {
  // Hindi spelling variants
  chaar: 4, panch: 5, paach: 5, che: 6, chhah: 6, chah: 6, chheh: 6, chhey: 6, chhai: 6, sat: 7,
  aat: 8, dus: 10, bis: 20, tis: 30, chaalis: 40, chalees: 40, pachaas: 50, assee: 80, nabbey: 90,
  nabe: 90, sau: 100, gyara: 11, bara: 12, pandra: 15, sola: 16,
  // Marathi
  don: 2, pach: 5, saha: 6, daha: 10, vees: 20, pannas: 50, aimshi: 80, navvad: 90,
  shambhar: 100, ekshe: 100,
  // Kannada
  ondu: 1, eradu: 2, mooru: 3, muru: 3, naalku: 4, nalku: 4, aidu: 5, aaru: 6, aru: 6, elu: 7,
  aelu: 7, entu: 8, ombattu: 9, hattu: 10, ippattu: 20, moovattu: 30, muvattu: 30,
  nalavattu: 40, nalvattu: 40, aivattu: 50, aivathu: 50, aravattu: 60, eppattu: 70,
  embattu: 80, tombattu: 90, nooru: 100,
  // Tamil
  onnu: 1, ondru: 1, onru: 1, rendu: 2, irandu: 2, moonu: 3, moondru: 3, naalu: 4, naangu: 4,
  anju: 5, ainthu: 5, ezhu: 7, ettu: 8, onbadhu: 9, ombodhu: 9, pathu: 10, paththu: 10,
  irupathu: 20, muppathu: 30, naarpathu: 40, narpathu: 40, aimbathu: 50, arubathu: 60,
  ezhubathu: 70, enbathu: 80, thonnooru: 90, nootri: 100,
  // Telugu
  okati: 1, moodu: 3, mudu: 3, nalugu: 4, edu: 7, enimidi: 8, enmidi: 8, tommidi: 9, padi: 10,
  iravai: 20, muppai: 30, nalabhai: 40, nalabai: 40, yabhai: 50, yabai: 50, aravai: 60,
  debbai: 70, enabhai: 80, enabai: 80, tombhai: 90, vanda: 100, vandha: 100, noota: 100,
  // Bengali
  dui: 2, tin: 3, chhoy: 6, choy: 6, noy: 9, dosh: 10, kuri: 20, tirish: 30, chollish: 40,
  ponchash: 50, shat: 60, sottor: 70, ashi: 80, nobboi: 90, eksho: 100,
  // Devanagari (Hindi / Marathi)
  'एक': 1, 'दो': 2, 'दोन': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'पाच': 5, 'छह': 6, 'छः': 6,
  'छे': 6, 'सहा': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'नऊ': 9, 'दस': 10, 'दहा': 10, 'ग्यारह': 11,
  'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18,
  'उन्नीस': 19, 'बीस': 20, 'वीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70,
  'अस्सी': 80, 'नब्बे': 90, 'सौ': 100, 'शंभर': 100, 'एकशे': 100,
  // Kannada script
  'ಒಂದು': 1, 'ಎರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8,
  'ಒಂಬತ್ತು': 9, 'ಹತ್ತು': 10, 'ನೂರು': 100,
  // Tamil script
  'ஒன்று': 1, 'இரண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'ஐந்து': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8,
  'ஒன்பது': 9, 'பத்து': 10, 'நூறு': 100,
  // Telugu script
  'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8,
  'తొమ్మిది': 9, 'పది': 10, 'వంద': 100,
  // Gujarati
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5, 'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10,
  'વીસ': 20, 'ત્રીસ': 30, 'ચાલીસ': 40, 'પચાસ': 50, 'સાઠ': 60, 'સિત્તેર': 70, 'એંસી': 80, 'નેવું': 90, 'સો': 100,
  // Malayalam
  'ഒന്ന്': 1, 'രണ്ട്': 2, 'മൂന്ന്': 3, 'നാല്': 4, 'അഞ്ച്': 5, 'ആറ്': 6, 'ഏഴ്': 7, 'എട്ട്': 8, 'ഒമ്പത്': 9,
  'പത്ത്': 10, 'നൂറ്': 100, randu: 2, moonnu: 3, anchu: 5, ombathu: 9,
  // Punjabi
  'ਇੱਕ': 1, 'ਦੋ': 2, 'ਤਿੰਨ': 3, 'ਚਾਰ': 4, 'ਪੰਜ': 5, 'ਛੇ': 6, 'ਸੱਤ': 7, 'ਅੱਠ': 8, 'ਨੌਂ': 9, 'ਦਸ': 10,
  'ਵੀਹ': 20, 'ਤੀਹ': 30, 'ਚਾਲੀ': 40, 'ਪੰਜਾਹ': 50, 'ਸੱਠ': 60, 'ਸੱਤਰ': 70, 'ਅੱਸੀ': 80, 'ਨੱਬੇ': 90, 'ਸੌ': 100,
  ikk: 1, tinn: 3, panj: 5, chaali: 40,
  // Odia
  'ଏକ': 1, 'ଦୁଇ': 2, 'ତିନି': 3, 'ଚାରି': 4, 'ପାଞ୍ଚ': 5, 'ଛଅ': 6, 'ସାତ': 7, 'ଆଠ': 8, 'ନଅ': 9, 'ଦଶ': 10, 'ଶହେ': 100,
  tini: 3, chari: 4, sahe: 100,
  // Assamese
  'চাৰি': 4, 'দহ': 10, 'এশ': 100,
  // Urdu, Kashmiri, Sindhi (Perso-Arabic)
  'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5, 'چھ': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10,
  'بیس': 20, 'تیس': 30, 'چالیس': 40, 'پچاس': 50, 'ساٹھ': 60, 'ستر': 70, 'اسی': 80, 'نوے': 90, 'سو': 100,
  // Nepali
  'दुई': 2, 'छ': 6, 'सय': 100, saya: 100,
  // Bengali script
  'এক': 1, 'দুই': 2, 'তিন': 3, 'চার': 4, 'পাঁচ': 5, 'ছয়': 6, 'সাত': 7, 'আট': 8, 'নয়': 9,
  'দশ': 10, 'একশো': 100,
}

export const NUMBER_WORDS: Record<string, number> = (() => {
  const map: Record<string, number> = { ...ENGLISH }
  HINDI_1_99.forEach((w, i) => (map[w] = i + 1))
  Object.assign(map, EXTRA)
  return map
})()

/** Words that add a half to the following number: "saadhe paanch" = 5.5 */
const HALF_PREFIX = new Set(['saadhe', 'sadhe', 'saade', 'sade', 'साढ़े', 'साडे', 'साढे'])
/** Fixed fractional words: "dedh" = 1.5, "dhai" = 2.5 */
const FRACTION_WORDS: Record<string, number> = {
  dedh: 1.5, derh: 1.5, 'डेढ़': 1.5, dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5, 'अडीच': 2.5, adich: 2.5,
}
const POINT_WORDS = new Set(['point', 'dot', 'dashamlav', 'दशमलव', 'पॉइंट'])

// Devanagari, Bengali/Assamese, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam,
// Arabic-Indic and Extended (Urdu, Kashmiri, Sindhi), Ol Chiki (Santali), Meetei Mayek (Manipuri)
const INDIC_DIGIT_BASES = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0660, 0x06f0, 0x1c50, 0xabf0]

export function convertIndicDigits(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    const base = INDIC_DIGIT_BASES.find((b) => code >= b && code <= b + 9)
    out += base !== undefined ? String(code - base) : ch
  }
  return out
}

interface Tok {
  text: string
  /** numeric value when the token is a number (word or digits) */
  value?: number
  fromWord?: boolean
}

function combineRun(vals: number[]): number[] {
  const out: number[] = []
  let cur: number | null = null
  for (const v of vals) {
    if (cur === null) {
      cur = v
      continue
    }
    if (v === 100) {
      if (cur < 10) cur = cur * 100
      else {
        out.push(cur)
        cur = 100
      }
    } else if (cur >= 100 && cur % 100 === 0 && v < 100) {
      cur += v // "ek sau" + "chalis" = 140
    } else if (cur > 100 && cur % 10 === 0 && v < 10) {
      cur += v // "one forty" + "five" = 145
    } else if (cur >= 20 && cur < 100 && cur % 10 === 0 && v < 10) {
      cur += v // "twenty" + "five"
    } else if ((cur === 1 || cur === 2) && v >= 10 && v < 100) {
      cur = cur * 100 + v // "one forty" = 140, "two twenty" = 220
    } else {
      out.push(cur)
      cur = v
    }
  }
  if (cur !== null) out.push(cur)
  return out
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
}

/**
 * Replace number words with digits. Keeps all other words intact (lower-cased).
 * "Bed 3, chhe centimetre, dhadkan ek sau chalis" -> "bed 3 , 6 centimetre , dhadkan 140"
 */
export function normalizeNumbers(input: string): string {
  const text = convertIndicDigits(input.toLowerCase().normalize('NFC'))
  const raw = text.match(/\d+(?:[.:]\d+)?|[\p{L}\p{M}]+|[^\s\p{L}\p{M}\d]/gu) ?? []

  const toks: Tok[] = raw.map((t) => {
    if (/^\d+(\.\d+)?$/.test(t)) return { text: t, value: Number(t) }
    if (t in NUMBER_WORDS) return { text: t, value: NUMBER_WORDS[t], fromWord: true }
    return { text: t }
  })

  // Pass 1: merge runs of numeric tokens that include at least one word.
  const merged: Tok[] = []
  for (let i = 0; i < toks.length; ) {
    if (toks[i].value === undefined) {
      merged.push(toks[i++])
      continue
    }
    let j = i
    const isHundredAnd = (k: number) =>
      toks[k].text === 'and' && (toks[k - 1]?.value ?? 0) >= 100 && toks[k - 1].value! % 100 === 0 && toks[k + 1]?.value !== undefined
    while (j < toks.length && (toks[j].value !== undefined || isHundredAnd(j))) j++
    const run = toks.slice(i, j).filter((t) => t.value !== undefined)
    // Combine consecutive spoken words only. A digit never merges with a word:
    // "bed 150 six centimetre" is bed 150 and 6 cm, not 156.
    let k = 0
    while (k < run.length) {
      if (!run[k].fromWord) {
        merged.push(run[k++])
        continue
      }
      let m = k
      while (m < run.length && run[m].fromWord) m++
      for (const v of combineRun(run.slice(k, m).map((t) => t.value!))) merged.push({ text: fmt(v), value: v })
      k = m
    }
    i = j
  }

  // Pass 2: halves, fractions and decimal points.
  const out: Tok[] = []
  for (let i = 0; i < merged.length; i++) {
    const t = merged[i]
    if (t.text in FRACTION_WORDS) {
      const v = FRACTION_WORDS[t.text]
      out.push({ text: fmt(v), value: v })
      continue
    }
    if (HALF_PREFIX.has(t.text) && merged[i + 1]?.value !== undefined) {
      const v = merged[i + 1].value! + 0.5
      out.push({ text: fmt(v), value: v })
      i++
      continue
    }
    const prev = out[out.length - 1]
    if (POINT_WORDS.has(t.text) && prev?.value !== undefined && Number.isInteger(prev.value)) {
      const next = merged[i + 1]
      if (next?.value !== undefined && Number.isInteger(next.value)) {
        const v = Number(`${prev.value}.${next.value}`)
        out[out.length - 1] = { text: fmt(v), value: v }
        i++
        continue
      }
    }
    if (t.text === 'half' || t.text === 'aadha') {
      // "five and a half" / "five half"
      let k = out.length - 1
      while (k >= 0 && (out[k].text === 'and' || out[k].text === 'a')) k--
      if (k >= 0 && out[k].value !== undefined) {
        const v = out[k].value! + 0.5
        out.length = k
        out.push({ text: fmt(v), value: v })
        continue
      }
    }
    out.push(t)
  }

  return out
    .map((t) => t.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}
