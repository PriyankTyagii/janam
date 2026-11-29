/**
 * Short-clip recorder with simple energy-based voice activity detection (VAD).
 * - Calibrates to the room's noise floor for the first 300 ms.
 * - Starts the clip when speech rises above the floor, stops after ~1.1 s of silence.
 * - Clips with under 0.5 s of speech are ignored (coughs, clatter, monitor beeps).
 */
export type RecordResult =
  | { ok: true; wav: Blob; speechMs: number }
  | { ok: false; reason: 'silence' | 'short' | 'denied' | 'unsupported' }

let stream: MediaStream | null = null

async function getStream(): Promise<MediaStream | null> {
  if (stream && stream.getAudioTracks().some((t) => t.readyState === 'live')) return stream
  if (!navigator.mediaDevices?.getUserMedia) return null
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  })
  return stream
}

export async function micPermission(): Promise<boolean> {
  try {
    return Boolean(await getStream())
  } catch {
    return false
  }
}

export interface RecordOptions {
  waitMs?: number
  maxMs?: number
  silenceMs?: number
  minSpeechMs?: number
  onLevel?: (level: number) => void
  signal?: AbortSignal
}

export async function recordUtterance(opts: RecordOptions = {}): Promise<RecordResult> {
  const { waitMs = 8000, maxMs = 15000, silenceMs = 1100, minSpeechMs = 500, onLevel, signal } = opts
  let s: MediaStream | null
  try {
    s = await getStream()
  } catch {
    return { ok: false, reason: 'denied' }
  }
  if (!s || typeof MediaRecorder === 'undefined') return { ok: false, reason: 'unsupported' }

  const ac = new AudioContext()
  const src = ac.createMediaStreamSource(s)
  const analyser = ac.createAnalyser()
  analyser.fftSize = 1024
  src.connect(analyser)
  const buf = new Float32Array(analyser.fftSize)

  const rec = new MediaRecorder(s)
  const chunks: BlobPart[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.start(100)

  const t0 = performance.now()
  let floor = 0
  let floorN = 0
  let speechStart = 0
  let lastVoice = 0
  let speechMs = 0
  let prev = t0

  const result = await new Promise<'speech' | 'silence'>((resolve) => {
    const tick = () => {
      if (signal?.aborted) return resolve('silence')
      const now = performance.now()
      analyser.getFloatTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += v * v
      const rms = Math.sqrt(sum / buf.length)
      onLevel?.(Math.min(1, rms * 12))
      const dt = now - prev
      prev = now
      if (now - t0 < 300) {
        floor = (floor * floorN + rms) / ++floorN
      } else {
        // Cap the floor: if she starts talking during calibration, her voice must not become the "noise".
        const threshold = Math.max(0.012, Math.min(floor * 2.8, 0.035))
        if (rms > threshold) {
          if (!speechStart) speechStart = now
          lastVoice = now
          speechMs += dt
        }
        if (speechStart && now - lastVoice > silenceMs) return resolve('speech')
        if (!speechStart && now - t0 > waitMs) return resolve('silence')
        if (now - t0 > maxMs) return resolve(speechStart ? 'speech' : 'silence')
      }
      setTimeout(tick, 30)
    }
    tick()
  })

  const stopped = new Promise<void>((r) => (rec.onstop = () => r()))
  rec.stop()
  await stopped
  src.disconnect()
  void ac.close()

  if (result === 'silence') return { ok: false, reason: 'silence' }
  if (speechMs < minSpeechMs) return { ok: false, reason: 'short' }
  const wav = await toWav16k(new Blob(chunks, { type: rec.mimeType }))
  return { ok: true, wav, speechMs }
}

/** Decode whatever MediaRecorder produced and re-encode as 16 kHz mono WAV (what STT likes best). */
async function toWav16k(blob: Blob): Promise<Blob> {
  const arr = await blob.arrayBuffer()
  const ac = new AudioContext()
  const decoded = await ac.decodeAudioData(arr)
  void ac.close()
  const rate = 16000
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate)
  const node = off.createBufferSource()
  node.buffer = decoded
  node.connect(off.destination)
  node.start()
  const rendered = await off.startRendering()
  const pcm = rendered.getChannelData(0)
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF')
  out.setUint32(4, 36 + pcm.length * 2, true)
  w(8, 'WAVE')
  w(12, 'fmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, 1, true)
  out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  w(36, 'data')
  out.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]))
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true)
  }
  return new Blob([out], { type: 'audio/wav' })
}
