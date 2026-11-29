/**
 * Transcript -> structured reading, using Claude with a strict JSON schema.
 * Returns null on any failure so the caller can fall back to the rule parser.
 */
import Anthropic from '@anthropic-ai/sdk'
import type { Extraction, FieldKey } from '../types'
import { llmKey } from './keys'

const MODEL = 'claude-opus-5-5'

const nullable = (type: 'number' | 'string' | 'integer') => ({ type: [type, 'null'] })

const FIELD_KEYS: FieldKey[] = [
  'cervical_dilation_cm', 'fhr_bpm', 'contractions_per_10min', 'contraction_duration_sec',
  'maternal_pulse', 'bp_systolic', 'bp_diastolic', 'temperature_c', 'liquor', 'notes',
]

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['bed', ...FIELD_KEYS, 'low_confidence_fields'],
  properties: {
    bed: nullable('integer'),
    cervical_dilation_cm: nullable('number'),
    fhr_bpm: nullable('integer'),
    contractions_per_10min: nullable('integer'),
    contraction_duration_sec: nullable('integer'),
    maternal_pulse: nullable('integer'),
    bp_systolic: nullable('integer'),
    bp_diastolic: nullable('integer'),
    temperature_c: nullable('number'),
    liquor: { type: ['string', 'null'], enum: ['clear', 'meconium', 'blood', null] },
    notes: nullable('string'),
    low_confidence_fields: { type: 'array', items: { type: 'string', enum: FIELD_KEYS } },
  },
}

const SYSTEM = `You turn a labour-room nurse's spoken note into partograph fields.
The note is a speech-to-text transcript from India: Hindi, Kannada, Tamil, Telugu, Marathi or Bengali mixed with English medical words, possibly misheard. Number words have mostly been converted to digits already.

Rules:
- Use null for anything the nurse did not say. Never guess or carry values over.
- "bed" is the bed number.
- If the nurse corrects herself ("140, nahi, 145" / "140 no 145"), keep the last value.
- "dhadkan", "heart rate", "FHR" = fetal heart rate unless clearly the mother's pulse ("pulse", "nadi", "nabz").
- "das minute mein teen contraction" = contractions_per_10min 3. Duration is in seconds.
- BP "120 by 80" = systolic 120, diastolic 80.
- Temperature in °C; convert °F if the value is above 45.
- liquor: clear / meconium (green, "hara") / blood.
- notes: short English note only for clinically relevant things not covered by a field, else null.
- Copy implausible numbers exactly as heard; the app range-checks them.
- List in low_confidence_fields any field you had to infer from unclear or garbled words.`

export function llmAvailable(): boolean {
  return Boolean(llmKey())
}

export async function extractWithLLM(transcript: string, activeBeds: number[]): Promise<Extraction | null> {
  const apiKey = llmKey()
  if (!apiKey) return null
  try {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 15_000, maxRetries: 1 })
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2048,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Beds currently in labour: ${activeBeds.length ? activeBeds.join(', ') : 'none'}.\nTranscript: ${transcript}`,
        },
      ],
    })
    if (res.stop_reason === 'refusal') return null
    const text = res.content.find((b) => b.type === 'text')
    if (!text || text.type !== 'text') return null
    const parsed = JSON.parse(text.text) as Extraction
    parsed.low_confidence_fields = (parsed.low_confidence_fields ?? []).filter((f) => FIELD_KEYS.includes(f))
    return parsed
  } catch (err) {
    console.warn('[janam] LLM extraction failed, using rule parser', err)
    return null
  }
}
