export type Liquor = 'clear' | 'meconium' | 'blood'

/** Fields the nurse can dictate in one reading. Null means "not said". */
export interface ReadingFields {
  cervical_dilation_cm: number | null
  fhr_bpm: number | null
  contractions_per_10min: number | null
  contraction_duration_sec: number | null
  maternal_pulse: number | null
  bp_systolic: number | null
  bp_diastolic: number | null
  temperature_c: number | null
  liquor: Liquor | null
  notes: string | null
}

export type FieldKey = keyof ReadingFields

/** Output of the extractor (LLM or rule parser) before validation. */
export interface Extraction extends ReadingFields {
  bed: number | null
  low_confidence_fields: FieldKey[]
}

export interface Reading extends ReadingFields {
  id: string
  time: number
  lowConfidence: FieldKey[]
  transcript?: string
  /** Nurse on duty when this was recorded (accountability). */
  by?: string
}

export interface Delivery {
  at: number
  timeLabel: string | null
  sex: 'girl' | 'boy' | null
  criedAtBirth: boolean | null
}

export interface Patient {
  id: string
  bed: number
  admittedAt: number
  status: 'active' | 'delivered' | 'closed'
  readings: Reading[]
  delivery?: Delivery
  /** Alert keys that have already been spoken, so we never repeat them. */
  announced: string[]
  /** Last time a reminder of each kind was spoken. */
  lastReminder: Record<string, number>
}

export type UndoAction =
  | { kind: 'reading'; patientId: string; readingId: string }
  | { kind: 'admit'; patientId: string; replacedId?: string }
  | { kind: 'deliver'; patientId: string }

/** One raised alert, kept as an audit trail: when raised, who was told, when acknowledged. */
export interface AlertEvent {
  id: string
  patientId: string
  bed: number
  key: string
  code: Alert['code']
  severity: Severity
  message: string
  /** App-clock time (virtual in Demo mode). */
  raisedAt: number
  /** Real wall-clock time, for repeat and escalation timers. */
  raisedReal: number
  ackAt?: number
  /** Nurse who acknowledged. */
  ackBy?: string
  /** Set when the entry that raised it was undone. Kept for the audit trail. */
  retractedAt?: number
  /** Wall-clock times the on-call doctor was notified. */
  notified: number[]
  lastRepeatReal?: number
}

export interface WardState {
  patients: Patient[]
  undo: UndoAction[]
  alerts: AlertEvent[]
}

export type Severity = 'amber' | 'red'

export interface Alert {
  key: string
  code:
    | 'alert_line'
    | 'action_line'
    | 'fhr_low'
    | 'fhr_high'
    | 'tachysystole'
    | 'bp_high'
    | 'temp_high'
    | 'meconium'
    | 'blood_liquor'
  severity: Severity
  /** Short English phrase, e.g. "crossed the action line". */
  message: string
}

/** English plus the 22 scheduled languages of India (Sarvam's codes). */
export type LangCode =
  | 'en' | 'hi' | 'bn' | 'mr' | 'te' | 'ta' | 'gu' | 'ur' | 'kn' | 'od' | 'ml' | 'pa'
  | 'as' | 'mai' | 'sat' | 'ks' | 'ne' | 'kok' | 'sd' | 'doi' | 'mni' | 'brx' | 'sa'
