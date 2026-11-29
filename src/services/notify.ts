/**
 * Push notifications to the on-call doctor's phone through ntfy (https://ntfy.sh, open source,
 * self-hostable). The doctor installs the ntfy app and subscribes to the ward's topic.
 *
 * Only the bed number and the alert go out: no names or identifiers. A topic name works like
 * a password, so it is long and random; a hospital should self-host ntfy with access control.
 */
import { settings } from '../store/settings'
import type { AlertEvent } from '../types'

export function newTopic(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return `janam-${Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16)}`
}

export function notifyConfigured(): boolean {
  return Boolean(settings.get().notifyTopic)
}

export function subscribeUrl(): string {
  const { notifyServer, notifyTopic } = settings.get()
  return `${notifyServer.replace(/\/$/, '')}/${notifyTopic}`
}

interface Push {
  title: string
  message: string
  priority: 1 | 2 | 3 | 4 | 5
  tags: string[]
}

async function publish(push: Push): Promise<boolean> {
  const { notifyServer, notifyTopic } = settings.get()
  if (!notifyTopic) return false
  try {
    const res = await fetch(notifyServer.replace(/\/$/, '') + '/', {
      method: 'POST',
      body: JSON.stringify({ topic: notifyTopic, ...push, click: location.href.split('#')[0] + '#/alerts' }),
    })
    return res.ok
  } catch (err) {
    console.warn('[janam] doctor notification failed', err)
    return false
  }
}

const demoTag = (demo: boolean) => (demo ? '[Demo] ' : '')

export function notifyAlert(a: AlertEvent, kind: 'new' | 'unacknowledged', demo = false): Promise<boolean> {
  const unacked = kind === 'unacknowledged'
  return publish({
    title: `${demoTag(demo)}${unacked ? 'STILL OPEN: ' : ''}Bed ${a.bed}, ${a.message}`,
    message: unacked
      ? `Not acknowledged on the ward for over ${Math.round((Date.now() - a.raisedReal) / 60_000)} min. Please attend Bed ${a.bed}.`
      : `Labour ward alert raised by Janam. Please review Bed ${a.bed}.`,
    priority: a.severity === 'red' ? 5 : 4,
    tags: [a.severity === 'red' ? 'rotating_light' : 'warning'],
  })
}

export function notifyAcknowledged(bed: number, demo = false): Promise<boolean> {
  return publish({ title: `${demoTag(demo)}Bed ${bed} alert acknowledged`, message: 'A nurse has acknowledged the alert on the ward.', priority: 2, tags: ['white_check_mark'] })
}

export function notifyTest(): Promise<boolean> {
  return publish({ title: 'Janam test alert', message: 'Doctor alerts are working for this ward.', priority: 3, tags: ['bell'] })
}
