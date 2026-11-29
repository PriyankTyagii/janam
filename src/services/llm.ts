/**
 * Transcript -> structured reading with a strict JSON schema, through an
 * OpenAI-compatible chat completions API. The provider is picked from the key:
 *   gsk_...  -> Groq (default model openai/gpt-oss-120b)
 *   xai-...  -> xAI Grok (default model grok-4.20-0309-non-reasoning)
 * Returns null on any failure so the caller can fall back to the rule parser.
 */
import type { Extraction, FieldKey } from '../types'
import { llmKey } from './keys'

interface Provider {
  name: string
  endpoint: string
  model: string
  extra: Record<string, unknown>
}

export function providerFor(key: string): Provider {
  const override = import.meta.env.VITE_LLM_MODEL
  if (key.startsWith('gsk_')) {
    // Low reasoning effort: a one-line clinical note needs speed, not depth.
    return { name: 'Groq', endpoint: 'https://api.groq.com/openai/v1/chat/completions', model: override || 'openai/gpt-oss-120b', extra: { reasoning_effort: 'low' } }
  }
  return { name: 'Grok', endpoint: 'https://api.x.ai/v1/chat/completions', model: override || 'grok-4.20-0309-non-reasoning', extra: {} }
}

const nullable = (type: 'number' | 'string' | 'integer') => ({ anyOf: [{ type }, { type: 'null' }] })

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
    liquor: { anyOf: [{ type: 'string', enum: ['clear', 'meconium', 'blood'] }, { type: 'null' }] },
    notes: nullable('string'),
    low_confidence_fields: { type: 'array', items: { type: 'string', enum: FIELD_KEYS } },
  },
}

const SYSTEM = `You turn a labour-room nurse's spoken note into partograph fields.
The note is a speech-to-text transcript from India: Hindi, Kannada, Tamil, Telugu, Marathi or Bengali mixed with English medical words, possibly misheard. Number words have mostly been converted to digits already.

Rules:
- Use null for anything the nurse did not say. Never guess or carry values over.
- "bed" is the bed number only if the nurse said one. If she did not, bed is null: never infer it from the list of beds.
- If the nurse corrects herself ("140, nahi, 145" / "140 no 145"), keep the last value.
- "dhadkan", "heart rate", "FHR" = fetal heart rate unless clearly the mother's pulse ("pulse", "nadi", "nabz").
- "das minute mein teen contraction" = contractions_per_10min 3. Duration is in seconds.
- BP "120 by 80" = systolic 120, diastolic 80.
- Temperature in °C; convert °F if the value is above 45.
- liquor: clear / meconium (green, "hara") / blood.
- notes: short English note only for clinically relevant things not covered by a field, else null.
- Copy implausible numbers exactly as heard; the app range-checks them.
- List in low_confidence_fields any field you had to infer from unclear or garbled words.
Reply with the JSON object only.`

export function llmAvailable(): boolean {
  return Boolean(llmKey())
}

export async function extractWithLLM(transcript: string, activeBeds: number[]): Promise<Extraction | null> {
  const apiKey = llmKey()
  if (!apiKey) return null
  const provider = providerFor(apiKey)
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12_000)
  try {
    const res = await fetch(provider.endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: provider.model,
        temperature: 0,
        ...provider.extra,
        messages: [
          { role: 'system', content: SYSTEM },
          {
            role: 'user',
            content: `Beds currently in labour: ${activeBeds.length ? activeBeds.join(', ') : 'none'}.\nTranscript: ${transcript}`,
          },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'partograph_reading', schema: SCHEMA, strict: true } },
      }),
    })
    if (!res.ok) throw new Error(`${provider.name} ${res.status}: ${await res.text().catch(() => '')}`)
    const data = (await res.json()) as { choices?: { message?: { content?: string; refusal?: string | null } }[] }
    const msg = data.choices?.[0]?.message
    if (!msg?.content || msg.refusal) return null
    const parsed = JSON.parse(msg.content.replace(/^```(?:json)?\s*|\s*```$/g, '')) as Extraction
    parsed.low_confidence_fields = (parsed.low_confidence_fields ?? []).filter((f) => FIELD_KEYS.includes(f))
    return parsed
  } catch (err) {
    console.warn(`[janam] ${provider.name} extraction failed, using rule parser`, err)
    return null
  } finally {
    clearTimeout(timer)
  }
}
