/**
 * Clinical thresholds used by the plain-code alert engine.
 *
 * PLACEHOLDER: needs clinical review.
 * Values follow the WHO modified partograph and common Indian labour-room
 * protocols, but they have NOT been validated by a clinician for this app.
 * Do not use for patient care until reviewed and signed off.
 */
export const CLINICAL_RULES = {
  /** PLACEHOLDER: needs clinical review. Active phase (and the alert line) starts here. */
  activePhaseStartCm: 4,
  /** PLACEHOLDER: needs clinical review. Expected progress along the alert line. */
  alertLineCmPerHour: 1,
  /** PLACEHOLDER: needs clinical review. Action line sits this many hours right of the alert line. */
  actionLineOffsetHours: 4,

  /** PLACEHOLDER: needs clinical review. Fetal heart rate limits (bpm). */
  fhrLow: 110,
  fhrHigh: 160,

  /** PLACEHOLDER: needs clinical review. Alert when MORE than this many contractions in 10 min. */
  maxContractionsPer10Min: 5,

  /** PLACEHOLDER: needs clinical review. Alert when systolic >= or diastolic >= these. */
  bpSystolicHigh: 140,
  bpDiastolicHigh: 90,

  /** PLACEHOLDER: needs clinical review. Alert at or above this temperature (°C). */
  tempHighC: 37.5,

  /** PLACEHOLDER: needs clinical review. Meconium-stained liquor always alerts. */
  meconiumAlerts: true,

  /** PLACEHOLDER: needs clinical review. Spoken reminders. */
  fhrReminderMinutes: 30,
  dilationReminderHours: 4,
  /** Minimum gap before the same reminder is spoken again. */
  reminderRepeatMinutes: 10,

  /** PLACEHOLDER: needs clinical review. Repeat an unacknowledged red alert aloud this often. */
  alertRepeatMinutes: 5,
  /** PLACEHOLDER: needs clinical review. Notify the doctor again if still unacknowledged after this. */
  escalateAfterMinutes: 10,
} as const

/**
 * Plausible ranges for dictated values. Anything outside is treated as a
 * mishearing and the app asks back before saving.
 * PLACEHOLDER: needs clinical review.
 */
export const RANGES = {
  cervical_dilation_cm: [0, 10],
  fhr_bpm: [60, 220],
  contractions_per_10min: [0, 10],
  contraction_duration_sec: [5, 120],
  maternal_pulse: [40, 180],
  bp_systolic: [70, 220],
  bp_diastolic: [40, 140],
  temperature_c: [34, 42],
} as const

export type RangedField = keyof typeof RANGES

/**
 * How often each observation is due on the WHO modified partograph.
 * Used to ask the nurse about anything forgotten or overdue.
 * PLACEHOLDER: needs clinical review (intervals vary by protocol).
 */
export const OBSERVATION_SCHEDULE = [
  { field: 'fhr_bpm', label: 'heart rate', everyMinutes: 30 },
  { field: 'contractions_per_10min', label: 'contractions', everyMinutes: 30 },
  { field: 'maternal_pulse', label: 'pulse', everyMinutes: 30 },
  { field: 'bp_systolic', label: 'BP', everyMinutes: 240 },
  { field: 'temperature_c', label: 'temperature', everyMinutes: 120 },
  { field: 'cervical_dilation_cm', label: 'vaginal exam', everyMinutes: 240 },
] as const
