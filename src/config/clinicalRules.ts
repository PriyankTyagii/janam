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
