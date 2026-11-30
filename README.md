<div align="center">

<img src="public/brand/janam-logo.png" alt="Janam logo" width="150">

# Janam

### The labour chart that listens.

A hands-free, voice-first partograph for Indian labour rooms.<br>
**The nurse speaks. Janam charts it, says it back and raises the alarm.**

[**Live app**](https://priyanktyagii.github.io/janam/) · [Try it as a guest](https://priyanktyagii.github.io/janam/?guest=1) · [Quick start](#quick-start) · [How it works](#how-it-works)

![React 19](https://img.shields.io/badge/React-19-241F6B) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-241F6B) ![Docker](https://img.shields.io/badge/docker%20compose-up-5B4BDB) ![Languages](https://img.shields.io/badge/languages-22%20Indian%20%2B%20English-C2185B) ![No keys needed](https://img.shields.io/badge/API%20keys-optional-16794a)

<img src="docs/landing.png" alt="Janam landing page" width="900">

</div>

---

## Why Janam

In primary health centres, community health centres and district hospitals, **one staff nurse often watches two or three women in labour at once.** The WHO partograph is the chart that catches a slow, dangerous labour hours early, but on paper it is filled in late or not at all. The nurse is wearing gloves, she is moving between beds, and writing comes last.

| | |
|---|---|
| **93** | maternal deaths per 1,00,000 live births in India (SRS 2019–21) |
| **6%** | of 1,466 labour records in a Madhya Pradesh study had a partograph (BMJ Open, 2015) |
| **2.5 crore** | births registered in India in 2024, each one a labour someone has to watch (CRS 2024) |

**Janam turns the partograph into a conversation.** The phone sits on a stand an arm’s length away. During labour, the nurse never types or taps.

## Try it in 30 seconds

Open **[priyanktyagii.github.io/janam](https://priyanktyagii.github.io/janam/)** and press **Try the demo shift**. No account, microphone or API key needed.

It plays a 15-step night shift as a real conversation, with the nurse and Janam in two natural Hindi voices: admitting by voice, follow-up questions, “14 or 140?”, self-correction, undo, the live partograph, an action-line alert that buzzes the doctor’s phone, “dekh liya”, a delivery and the shift report.

<div align="center">
<img src="docs/demo.gif" alt="Demo shift: a sample labour replayed at 1 hour = 10 seconds, ending in an action-line alert and a referral" width="360">
</div>

## How it works

```mermaid
flowchart LR
    A["🎙️ Nurse speaks<br/>“Bed 3, chhe centimetre,<br/>dhadkan 140”"] --> B["Speech to text<br/>Sarvam saaras:v3<br/>(browser fallback)"]
    B --> C["Numbers normalised<br/>chhe → 6, ek sau chalis → 140"]
    C --> D["Extraction to JSON<br/>Groq / xAI<br/>(on-device fallback)"]
    D --> E{"Range check<br/>“14 or 140?”"}
    E --> F["Partograph plotted<br/>+ spoken confirmation"]
    F --> G{"Clinical rules<br/>(plain code)"}
    G -->|danger| H["🔴 Spoken alert · doctor push ·<br/>WhatsApp referral"]
```

1. **Speak.** Say “Janam” (or press the big mic) and give a reading in any of 22 Indian languages, mixed with English.
2. **Chart.** Janam extracts every field, plots the WHO partograph, confirms it aloud and asks for whatever is missing or overdue.
3. **Care.** When a reading crosses a threshold, the bed turns red, the alert is spoken, the on-call doctor’s phone buzzes and a referral summary is ready to send.

## Quick start

### With Docker (recommended)

```bash
docker compose up --build
```

Open **http://localhost:3000**. No API keys and no `.env` file are needed: without keys, Janam uses the browser’s own speech recognition and voice, and an on-device parser.

### With Node

```bash
npm install
cp .env.example .env    # optional: add your keys
npm run dev
```

Open the printed URL in Chrome or Edge.

| Key (all optional) | What it adds | Without it |
|---|---|---|
| `VITE_SARVAM_API_KEY` | Sarvam saaras:v3 speech-to-text and Bulbul v3 voice replies | Browser speech recognition and `speechSynthesis` |
| `VITE_LLM_API_KEY` | LLM extraction. A Groq key (`gsk_…`) uses `openai/gpt-oss-120b`; an xAI key (`xai-…`) uses Grok | On-device rule parser |
| `VITE_LLM_MODEL` | Override the model | Provider default |

Keys can also be pasted into **Settings** in the app; they stay in that browser only. Keys in a front-end bundle are readable by anyone with the page, so never deploy a build with real keys. In production, put a small proxy in front of [`src/services/`](src/services).

## What the nurse can say

| The nurse says | Janam does |
|---|---|
| “**Janam**” (or presses the mic) | Beeps and starts listening |
| “New patient Bed 3, active labour, four centimetre” | “Bed 3 admitted, 4 centimetre, chart started.” |
| “Bed 3, chhe centimetre, dhadkan 140, das minute mein teen contraction, BP 120 by 80” | Extracts every field, plots the partograph and confirms in one short sentence |
| *(right after a save)* | Asks for what is missing or overdue: “Bed 3, how long do the contractions last?” The nurse answers without repeating the bed, or says “skip” |
| *(a reading crosses a threshold)* | Turns the card red, speaks the alert, pushes it to the on-call doctor and opens **Send referral** with a pre-filled WhatsApp message |
| “Bed 3, dekh liya” | Acknowledges the alert. Unanswered red alerts repeat every 5 minutes and re-notify the doctor after 10 |
| “Read Bed 2” | Speaks the latest values and the trend, and opens that chart |
| “Handover” | Speaks a 20-second summary of every bed |
| “Bed 1 delivered, 3:40, baby girl, cried at birth” | Closes the chart and offers a printable partograph |
| “Undo” / “galat hai” | Removes the last entry. Any alert it raised is marked retracted, never silently deleted |
| “Report” | Speaks the shift summary and opens the shift report |

## Built for a real ward

| On a real ward… | Janam… |
|---|---|
| A check gets forgotten | Asks for anything overdue on the WHO schedule (heart rate every 30 min, BP every 4 h, temperature every 2 h, exam every 4 h) and shows it on each card |
| An alert is heard by no one | Logs every alert and keeps it open until someone says “dekh liya” or taps Acknowledge, repeating it aloud meanwhile |
| The doctor is off the ward | Pushes every alert to the on-call doctor’s phone (free, self-hostable [ntfy](https://ntfy.sh)), again after 10 minutes, and when it is acknowledged |
| Many nurses, many phones | Every phone on the same ward code feeds one live **Station board** |
| 200 beds | Filters by needs review, watch or checks due; understands “bed 150” and “teesra bed”. Tested: 200 beds render in under 200 ms |
| Accountability matters | Stamps every entry with the nurse on duty. The **Shift report** shows checks on schedule, every alert with notify and acknowledge times, and the full audit trail. Print or download as CSV |

<div align="center">
<img src="docs/ward-mid-demo.png" alt="Ward screen" width="260">&nbsp;&nbsp;
<img src="docs/ward-night.png" alt="Night mode" width="260">&nbsp;&nbsp;
<img src="docs/referral.png" alt="Referral summary" width="260">
</div>

## Safe by design

- **Alarms are plain code, not AI.** Thresholds live in [`src/config/clinicalRules.ts`](src/config/clinicalRules.ts), each marked *PLACEHOLDER: needs clinical review*:
  alert line at 1 cm/hour from 4 cm · action line 4 hours to its right · FHR below 110 or above 160 · more than 5 contractions in 10 minutes · BP 140/90 or more · temperature 37.5 °C or more · meconium-stained liquor.
- **Nothing is saved silently.** Every save is confirmed aloud; fields heard with low confidence are shown in amber.
- **Implausible values are asked back.** “Bed 3, did you say 14 or 140?” Janam saves only after “haan” or a corrected number.
- **No tracking.** Firebase Analytics is deliberately not loaded in a clinical tool.

<details>
<summary><b>Speech in a noisy, multilingual ward</b></summary>

- **Short clips, not open recording.** After the wake word, Janam records one utterance. Voice activity detection calibrates to the room’s noise and stops after about 1 second of silence. Clips with under 0.5 s of speech (coughs, clatter, monitor beeps) are ignored.
- **“Sorry, please repeat.”** If no bed or reading is heard, Janam asks again and listens for 8 more seconds.
- **Accents and code-mixing.** With a key, speech goes to Sarvam **saaras:v3** in `codemix` mode, so English medical words stay English and Indic words stay in their own script. Without a key, the browser’s Web Speech API is used.
- **Number words become digits before extraction**, romanised or native script: “chhe”, “aaru”, “six” and “छह” all become 6; “ek sau chalis”, “nooru nalavattu” and “one forty” all become 140; “saadhe paanch” becomes 5.5. See [`src/lib/numbers.ts`](src/lib/numbers.ts).
- **Extraction.** The transcript goes to an LLM (Groq or xAI) that returns strict JSON (bed, dilation, FHR, contractions, duration, pulse, BP, temperature, liquor, notes). With no key, or if the call fails, an on-device rule parser does the same job.
- **Ranges.** FHR 60–220, dilation 0–10, systolic 70–220, diastolic 40–140, pulse 40–180, temperature 34–42 °C.
- **Self-corrections.** In “140, nahi, 145”, the last value wins.
- **Missing bed.** Janam asks “Which bed?”, or assumes the only active bed and says so.

</details>

<details>
<summary><b>22 Indian languages</b></summary>

Janam understands and replies in English and all 22 scheduled languages of India: Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu and Urdu.

| | Languages | How replies are spoken |
|---|---|---|
| Bulbul’s own voice | Hindi, English, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia | In the language itself |
| Devanagari script | Bodo, Dogri, Konkani, Maithili, Nepali, Sanskrit | Hindi voice reads the native text |
| Assamese | Assamese | Bengali voice reads the native text |
| Perso-Arabic script | Urdu, Kashmiri, Sindhi | Native text on screen, right to left; the matching Hindi sentence is spoken |
| In progress | Manipuri, Santali | Speech recognition works; replies are in English until native translations are added |

Reply phrases for the newer languages are hand-written and **need native-speaker review**.

</details>

## What it depends on

Every external call goes through one folder, [`src/services/`](src/services), so any provider can be swapped in one place, and **every one has a fallback**.

| Service | Used for | If it gets costly or stops |
|---|---|---|
| Sarvam saaras:v3 | Speech-to-text, 22 languages | Browser speech recognition |
| Sarvam Bulbul v3 | Natural voice replies | The phone’s own text-to-speech |
| Groq / xAI Grok | Sentence → chart fields | On-device rule parser; open-weight model can be self-hosted |
| ntfy | Push alerts to the doctor | Free, open source, self-hostable |
| Firebase Authentication | Nurse sign-in | Guest mode works without it |

## Testing

```bash
npm test                                      # unit tests: numbers, parser, range checks, alert rules
npm run build                                 # type-check + production build
npx vite preview --port 4173 & npm run e2e    # Playwright: demo shift, voice flows, alerts, report
npm run stress                                # 200-bed ward: render time, freezes, filters, voice
node scripts/multidevice.mjs                  # two phones and a station board on one ward code
E2E_NTFY=1 npm run e2e                        # also checks a real push reaches the doctor
node scripts/auth.mjs                         # landing page and real Firebase sign-up, sign-in, sign-out
npm run demo-audio                            # re-record the demo voices (needs VITE_SARVAM_API_KEY)
```

## Tech stack

| | |
|---|---|
| **App** | Vite, React 19, TypeScript, Tailwind CSS v4, Recharts |
| **Voice** | Sarvam saaras:v3 (STT) and Bulbul v3 (TTS); Web Speech API for the wake word and as fallback |
| **AI** | Groq `openai/gpt-oss-120b` (about 1 s per reading) or xAI Grok, with strict JSON schema output |
| **Accounts** | Firebase Authentication (email/password and Google) |
| **Data** | `localStorage` for ward data; the demo uses separate storage and never touches the real ward |
| **Alerts** | ntfy push notifications |
| **Tests** | Vitest and Playwright |
| **Deploy** | Docker (nginx on port 3000) or any static host, such as GitHub Pages |

**Design.** Light by default, in Janam’s navy and violet, with green, amber and red kept only for clinical state, always with an icon and a label. Lexend, designed for reading ease, with Noto Sans Devanagari; vitals are set large in tabular numerals so they read from an arm’s length away. Night mode is one switch away in Settings.

<details>
<summary><b>Project structure</b></summary>

```
src/
  config/      clinical rules, languages and reply phrases
  demo/        the scripted demo shift and the 200-bed stress ward
  engine/      the voice engine: listen → understand → act
  lib/         number normaliser, parser, partograph maths, alerts, report
  services/    every external call: speech, LLM, TTS, push, auth, sync
  store/       ward, settings and UI state
  views/       ward, bed, alerts, handover, station board, report, print
  components/  bed cards, charts, voice dock, sheets
```

**Using your own Firebase project:** replace the web config in [`src/services/auth.ts`](src/services/auth.ts) (public by design), enable **Email/Password** and **Google** sign-in, and add your domain under Authorized domains.

</details>

## Clinical disclaimer

> **Janam is a documentation and alert aid. Clinical decisions remain with the care provider.**
> It is a hackathon prototype, not a medical device, and has not been clinically validated. Every threshold in `clinicalRules.ts` needs review by a qualified obstetric clinician before real use, and regional-language phrases should be reviewed by native speakers.

---

<div align="center">

**Janam** means *birth*. Every birth deserves someone listening.

Built hands-free with Wispr Flow for the *India Runs on Voice* hackathon (Scaler x Wispr).

</div>
