# Janam

**A hands-free partograph for Indian labour rooms. The nurse speaks; Janam charts it, confirms it aloud and raises the alarm.**

Live demo: **https://priyanktyagii.github.io/janam/** (press **Run demo**: no microphone or API keys needed)

![Demo mode: a sample labour replayed at 1 hour = 10 seconds, ending in an action-line alert and a referral](docs/demo.gif)

## The problem

In primary health centres, community health centres and district hospitals, one staff nurse often watches two or three women in labour at once. The WHO partograph is the tool that catches prolonged labour early. On a paper chart, though, it is often filled in late or not at all. The nurse is wearing gloves, she is moving between beds, and writing comes last.

Janam turns the partograph into a conversation. The phone sits on a stand an arm's length away. During labour the nurse never types or taps.

## Voice flow

| The nurse says | Janam does |
|---|---|
| “**Janam**” (or presses the big mic button) | Beeps and shows a pulsing mic |
| “New patient Bed 3, active labour, four centimetre” | “Bed 3 admitted, 4 centimetre, chart started.” |
| “Bed 3, chhe centimetre, dhadkan 140, das minute mein teen contraction, BP 120 by 80” | Extracts the fields, plots the partograph and confirms in one short sentence in the selected language |
| A reading that crosses a threshold | Turns the card red, speaks the alert and opens **Send referral**: an English summary with a pre-filled WhatsApp link |
| (FHR older than 30 min, or dilation older than 4 h) | Speaks a reminder |
| “Read Bed 2” | Speaks the latest values and the trend, and opens that chart |
| “Handover” | Speaks a summary of all beds (about 20 seconds) and shows it |
| “Bed 1 delivered, 3:40, baby girl, cried at birth” | Closes the chart and offers a printable partograph (print or save as PDF) |
| “Undo” / “galat hai” | Removes the last entry and says so |

**Alerts are plain code, not AI.** The thresholds are in [`src/config/clinicalRules.ts`](src/config/clinicalRules.ts), each marked *PLACEHOLDER: needs clinical review*:

- alert line at 1 cm/hour from 4 cm
- action line 4 hours to the right of the alert line
- FHR below 110 or above 160
- more than 5 contractions in 10 minutes
- BP of 140/90 or more
- temperature of 37.5 °C or more
- meconium-stained liquor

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
npx vite preview --port 4173 & npm run e2e   # Playwright: runs Demo mode end to end
```

## Tech stack

- Vite, React 19, TypeScript, Tailwind CSS v4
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
