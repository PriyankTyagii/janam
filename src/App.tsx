import { useEffect, useState } from 'react'
import { Header } from './components/Header'
import { ReferralSheet, SettingsSheet } from './components/Sheets'
import { VoiceDock } from './components/VoiceDock'
import { startAlertWatcher, startReminders, syncWakeWord } from './engine/voice'
import { useRoute } from './hooks'
import { setMuted } from './services/tts'
import { useAuth } from './services/auth'
import { settings, updateSettings, useSettings } from './store/settings'
import { AlertsView } from './views/AlertsView'
import { Landing } from './views/Landing'
import { BedView } from './views/BedView'
import { BoardView } from './views/BoardView'
import { startSync } from './services/sync'
import { HandoverView } from './views/HandoverView'
import { PrintView } from './views/PrintView'
import { ReportView } from './views/ReportView'
import { WardView } from './views/WardView'

// ?mute=1 silences speech (used by automated browser tests).
if (new URLSearchParams(location.search).has('mute')) setMuted(true)

export default function App() {
  const user = useAuth()
  const s = useSettings()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', s.theme === 'dark' && user.status !== 'signed-out')
  }, [s.theme, user.status])

  // The signed-in name becomes the "nurse on duty" stamp, unless she set one herself.
  useEffect(() => {
    if (user.status === 'signed-in' && user.name && !settings.get().nurseName) updateSettings({ nurseName: user.name })
  }, [user.status, user.name])

  if (user.status === 'loading') {
    return <div className="grid min-h-screen place-items-center text-ink-2" aria-busy="true">Opening Janam…</div>
  }
  if (user.status === 'signed-out') return <Landing />
  return <WardApp />
}

function WardApp() {
  const route = useRoute()
  const s = useSettings()
  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', s.theme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.theme === 'dark' ? '#0D1C1E' : '#F4F7F6')
  }, [s.theme])

  useEffect(() => {
    syncWakeWord()
  }, [s.lang, s.wakeWord])

  useEffect(() => startReminders(), [])
  useEffect(() => startAlertWatcher(), [])
  useEffect(() => startSync(), [])

  return (
    <div className="min-h-screen">
      <Header route={route} onSettings={() => setShowSettings(true)} />
      <main className="mx-auto max-w-5xl px-4 pt-5 pb-48 print:p-0">
        {route.name === 'ward' && <WardView />}
        {route.name === 'bed' && <BedView id={route.id} />}
        {route.name === 'handover' && <HandoverView />}
        {route.name === 'alerts' && <AlertsView />}
        {route.name === 'report' && <ReportView />}
        {route.name === 'board' && <BoardView onSettings={() => setShowSettings(true)} />}
        {route.name === 'print' && <PrintView id={route.id} />}
      </main>
      <VoiceDock />
      <ReferralSheet />
      {showSettings && <SettingsSheet onClose={() => setShowSettings(false)} />}
    </div>
  )
}
