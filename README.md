# Janam

**A hands-free partograph for Indian labour rooms. The nurse speaks; Janam charts it, confirms it aloud and raises the alarm.**

Live: **https://priyanktyagii.github.io/janam/**. Press **Try the demo shift** on the landing page: no account, microphone or API keys needed.
Straight to the app as a guest: **https://priyanktyagii.github.io/janam/?guest=1**

![Landing page](docs/landing.png)

![Demo mode: a sample labour replayed at 1 hour = 10 seconds, ending in an action-line alert and a referral](docs/demo.gif)

## The demo shift

**Try the demo shift** plays a 15-step night shift as a real conversation: the nurse in one natural Hindi voice, Janam in another (Sarvam Bulbul, pre-recorded, so the public site needs no API key). A caption explains each step: admitting by voice, follow-up questions, “14 or 140?”, self-correction, undo, the partograph read-out, an action-line alert with the doctor’s phone buzzing, “dekh liya”, a delivery and the shift report. Change a demo line? Re-record with `npm run demo-audio` (reads `VITE_SARVAM_API_KEY` from `.env`).

## The problem

In primary health centres, community health centres and district hospitals, one staff nurse often watches two or three women in labour at once. The WHO partograph is the tool that catches prolonged labour early. On a paper chart, though, it is often filled in late or not at all. The nurse is wearing gloves, she is moving between beds, and writing comes last.

Janam turns the partograph into a conversation. The phone sits on a stand an arm's length away. During labour the nurse never types or taps.

## Voice flow

| The nurse says | Janam does |
|---|---|
| “**Janam**” (or presses the big mic button) | Beeps and shows a pulsing mic |
| “New patient Bed 3, active labour, four centimetre” | “Bed 3 admitted, 4 centimetre, chart started.” |
| “Bed 3, chhe centimetre, dhadkan 140, das minute mein teen contraction, BP 120 by 80” | Extracts the fields, plots the partograph and confirms in one short sentence in the selected language |
| (right after a save) | Asks for what is missing or overdue on the WHO schedule: “Bed 3, how long do the contractions last?” or “BP and temperature also due”. The nurse answers without repeating the bed, or says “skip” |
| A reading that crosses a threshold | Turns the card red, speaks the alert, pushes it to the on-call doctor’s phone and opens **Send referral**: an English summary with a pre-filled WhatsApp link |
| “Bed 3, dekh liya” | Acknowledges the alert. Unacknowledged red alerts are repeated aloud every 5 minutes and escalated to the doctor again after 10 |
| (FHR older than 30 min, or dilation older than 4 h) | Speaks a reminder |
| “Read Bed 2” | Speaks the latest values and the trend, and opens that chart |
| “Handover” | Speaks a summary of all beds (about 20 seconds) and shows it |
| “Bed 1 delivered, 3:40, baby girl, cried at birth” | Closes the chart and offers a printable partograph (print or save as PDF) |
| “Undo” / “galat hai” | Removes the last entry and says so. Alerts it raised are marked retracted, never silently deleted |
| “Report” | Speaks the shift summary and opens the shift report |

**Alerts are plain code, not AI.** The thresholds are in [`src/config/clinicalRules.ts`](src/config/clinicalRules.ts), each marked *PLACEHOLDER: needs clinical review*:

- alert line at 1 cm/hour from 4 cm
- action line 4 hours to the right of the alert line
- FHR below 110 or above 160
- more than 5 contractions in 10 minutes
- BP of 140/90 or more
- temperature of 37.5 °C or more
- meconium-stained liquor

## Built for a real hospital, not just a notetaker

| Problem on a real ward | What Janam does |
|---|---|
| The nurse forgets a check | After every save it asks for missing details and anything overdue on the partograph schedule (heart rate every 30 min, BP every 4 h, temperature every 2 h, exam every 4 h). Each card shows exactly what is due |
| An alert is heard by no one | Every alert is logged and stays open until someone says “dekh liya” or taps Acknowledge. Open alerts are repeated aloud and badged on every screen |
| The doctor is not on the ward | Push notification to the on-call doctor’s phone (free ntfy app) for every alert, again if still unacknowledged after 10 minutes, and when it is acknowledged. Self-hostable inside the hospital network |
| Many nurses, many phones | Every phone on the same ward code feeds one live **Station board** for the nurses’ station or the doctor |
| 200 beds | Filter by needs review, watch or checks due, search by bed number, compact list view. 3-digit and ordinal beds (“bed 150”, “teesra bed”) by voice. Tested: 200 beds render in under 200 ms with no UI freezes |
| Accountability | Every entry and acknowledgement is stamped with the nurse on duty. The **Shift report** shows checks done on schedule per bed, every alert with notify and acknowledge times, and the full audit trail of what was heard. Print or download as CSV |

![Station board: two nurses' phones on one ward](docs/station-board.png)
![A 200-bed ward filtered to beds that need review](docs/ward-200-needs-review.png)

## 22 languages

Janam understands and replies in English and all 22 scheduled languages of India: Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu and Urdu.

| | Languages | How replies are spoken |
|---|---|---|
| Bulbul's own voice | Hindi, English, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia | In the language itself |
| Devanagari script | Bodo, Dogri, Konkani, Maithili, Nepali, Sanskrit | Hindi voice reads the native text |
| Assamese | Assamese | Bengali voice reads the native text |
| Perso-Arabic script | Urdu, Kashmiri, Sindhi | Native text on screen, right to left; the matching Hindi sentence is spoken |
| In progress | Manipuri, Santali | Speech recognition works; replies are in English until native translations are added |

Speech recognition (Sarvam saaras:v3) covers all 22. Number words and native digits are normalised for every script. Reply phrases for the newer languages are hand-written and **need native-speaker review**.

## Noise and mixed language

- **Short clips, not open recording.** After the wake word, Janam records one utterance. Energy-based voice activity detection calibrates to the room's noise floor and stops after about 1 second of silence. Clips with less than 0.5 s of speech (coughs, clatter, monitor beeps) are ignored.
- **“Sorry, please repeat.”** If there is no bed or no reading in what it heard, Janam asks again and listens for 8 more seconds.
- **Accents and code-mixing.** With a key, speech goes to Sarvam **saaras:v3** with automatic language detection in `codemix` mode, so English medical words stay English and Indic words stay in their own script. Without a key, it falls back to the browser's Web Speech API.
- **Number words are normalised to digits before extraction** in English, Hindi, Marathi, Kannada, Tamil, Telugu and Bengali, romanised or in native script. For example, “chhe”, “aaru”, “six” and “छह” all become 6, and “ek sau chalis”, “nooru nalavattu” and “one forty” all become 140. “Saadhe paanch” becomes 5.5. See [`src/lib/numbers.ts`](src/lib/numbers.ts).
- **Extraction.** The normalised transcript goes to an LLM (Groq or xAI Grok), which returns strict JSON (bed, dilation, FHR, contractions, duration, pulse, BP, temperature, liquor, notes, with null for anything not said). With no key, or if the call fails, an on-device rule parser does the same job.
- **Range checks.** Implausible values are asked back: “Bed 3, did you say 14 or 140?” Janam saves only after “haan” or a corrected number. Ranges: FHR 60–220, dilation 0–10, systolic 70–220, diastolic 40–140, pulse 40–180, temperature 34–42 °C.
- **Self-corrections.** In “140, nahi, 145”, the last value wins.
- **Missing bed.** Janam asks “Which bed?”. If only one bed is active, it assumes that bed and says so.
- **Nothing is saved silently.** Every save is confirmed aloud. Fields heard with low confidence are shown in amber with a dotted underline.

## Run it with Docker

```bash
docker compose up --build
```

Open http://localhost:3000. No API keys or `.env` file are needed: without keys Janam uses the browser's speech recognition and voice, and the on-device parser.

## Run it locally

```bash
npm install
cp .env.example .env    # optional: add VITE_SARVAM_API_KEY and VITE_LLM_API_KEY
npm run dev
```

Open the printed URL in Chrome or Edge. Both keys are optional:

| Key | What it adds | Without it |
|---|---|---|
| `VITE_SARVAM_API_KEY` | Sarvam saaras:v3 speech-to-text and Bulbul v3 voice replies | Browser speech recognition and `speechSynthesis` |
| `VITE_LLM_API_KEY` | LLM extraction of chart fields. A Groq key (`gsk_…`) uses `openai/gpt-oss-120b`; an xAI key (`xai-…`) uses Grok | On-device rule parser |
| `VITE_LLM_MODEL` | Override the model | Provider default |

You can also paste keys into **Settings** in the app. They are stored only in that browser. Keys in a front-end bundle can be read by anyone who has the page, so never deploy a build with real keys. For production, put a small proxy in front of `src/services/`.

```bash
npm test          # unit tests: number normaliser, parser, range checks, alert rules
npm run build     # type-check + production build
npx vite preview --port 4173 & npm run e2e   # Playwright: Demo mode, voice flows, alerts, report
npm run stress                                # 200-bed ward: render time, freezes, filters, voice
node scripts/multidevice.mjs                  # two phones and a station board on one ward code
E2E_NTFY=1 npm run e2e                        # also checks a real push reaches the doctor's topic
node scripts/auth.mjs                         # landing page and real Firebase sign-up, sign-in, sign-out
```

## Accounts

Sign in with email and password or Google (Firebase Authentication). The account name is stamped on every entry as the nurse on duty. Guests can try everything with demo data. Firebase Analytics is deliberately not loaded: no tracking in a clinical tool.

To use your own Firebase project, replace the web config in [`src/services/auth.ts`](src/services/auth.ts) (it is public by design), enable **Email/Password** and **Google** under Authentication → Sign-in method, and add your site's domain under Authentication → Settings → Authorized domains.

## Tech stack

- Vite, React 19, TypeScript, Tailwind CSS v4
- Firebase Authentication (email/password and Google)
- Recharts for the partograph and vitals charts
- `localStorage` for ward data (Demo mode uses separate storage and never touches the real ward)
- Sarvam AI: saaras:v3 speech-to-text and Bulbul v3 text-to-speech
- Groq (`openai/gpt-oss-120b`, about 1 s per reading) or xAI Grok (`grok-4.20-0309-non-reasoning`) for extraction, with strict JSON schema output. The provider is picked from the key
- Web Speech API for the wake word and as a no-key fallback
- Vitest and Playwright for tests
- Every external call goes through [`src/services/`](src/services), so keys and providers can be swapped in one place

The design is light by default: white cards on a fresh off-white ground with a lagoon-teal brand colour, and status colours (green, amber, red) kept only for clinical state, always with an icon and a label. The typeface is Lexend, designed for reading ease, with Noto Sans Devanagari for Hindi; vitals are set large in tabular numerals so they read from an arm's length away. Night mode is one switch away in Settings.

## Clinical disclaimer

**Janam is a documentation and alert aid. Clinical decisions remain with the care provider.** It is a hackathon prototype. It is not a medical device and has not been clinically validated. Every threshold in `clinicalRules.ts` needs review by a qualified obstetric clinician before any real use. Spoken phrases in regional languages should be reviewed by native speakers.

---

Built hands-free with Wispr Flow for the *India Runs on Voice* hackathon (Scaler x Wispr).
