import { useEffect, useRef, useState } from 'react'
import './App.css'

declare global {
  interface Window {
    electronAPI?: {
      getStartupStatus: () => Promise<{ openAtLogin: boolean }>
      setStartupEnabled: (enabled: boolean) => Promise<{ openAtLogin: boolean }>
      closeApp: () => Promise<void>
      onSystemSuspend: (callback: (suspendedAt: number) => void) => () => void
      onSystemResume: (callback: (sleptFor: number) => void) => () => void
    }
  }
}

function formatElapsed(milliseconds: number) {
  const totalSeconds = Math.floor(milliseconds / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

function App() {
  const runningStartedAt = useRef(Date.now())
  const accumulatedElapsed = useRef(0)
  const [elapsed, setElapsed] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isSleeping, setIsSleeping] = useState(false)
  const isPausedRef = useRef(false)
  const isSleepingRef = useRef(false)
  const [showStartupPrompt, setShowStartupPrompt] = useState(false)

  useEffect(() => {
    if (isPaused || isSleeping) {
      return
    }

    const timer = window.setInterval(() => {
      setElapsed(accumulatedElapsed.current + Date.now() - runningStartedAt.current)
    }, 250)

    return () => window.clearInterval(timer)
  }, [isPaused, isSleeping])

  useEffect(() => {
    if (!window.electronAPI) {
      return
    }

    const removeSuspendListener = window.electronAPI.onSystemSuspend((suspendedAt) => {
      if (!isSleepingRef.current && !isPausedRef.current) {
        accumulatedElapsed.current += Math.max(0, suspendedAt - runningStartedAt.current)
        setElapsed(accumulatedElapsed.current)
      }
      isSleepingRef.current = true
      setIsSleeping(true)
    })

    const removeResumeListener = window.electronAPI.onSystemResume((sleptFor) => {
      if (!isSleepingRef.current && !isPausedRef.current) {
        runningStartedAt.current += Math.max(0, sleptFor)
      } else if (!isPausedRef.current) {
        runningStartedAt.current = Date.now()
      }
      isSleepingRef.current = false
      setIsSleeping(false)
    })

    return () => {
      removeSuspendListener()
      removeResumeListener()
    }
  }, [])

  useEffect(() => {
    if (!window.electronAPI || localStorage.getItem('workTimerStartupChoice')) {
      return
    }

    window.electronAPI.getStartupStatus().then((status) => {
      if (!status.openAtLogin) {
        setShowStartupPrompt(true)
      } else {
        localStorage.setItem('workTimerStartupChoice', 'enabled')
      }
    })
  }, [])

  const chooseStartup = async (enabled: boolean) => {
    if (window.electronAPI) {
      await window.electronAPI.setStartupEnabled(enabled)
    }
    localStorage.setItem('workTimerStartupChoice', enabled ? 'enabled' : 'disabled')
    setShowStartupPrompt(false)
  }

  const resetTimer = () => {
    runningStartedAt.current = Date.now()
    accumulatedElapsed.current = 0
    setElapsed(0)
  }

  const togglePause = () => {
    if (isPaused) {
      runningStartedAt.current = Date.now()
      isPausedRef.current = false
      setIsPaused(false)
      return
    }

    accumulatedElapsed.current += Date.now() - runningStartedAt.current
    setElapsed(accumulatedElapsed.current)
    isPausedRef.current = true
    setIsPaused(true)
  }

  const closeTimer = () => {
    if (window.electronAPI) {
      window.electronAPI.closeApp()
    }
  }

  return (
    <main className="timer-app">
      <header className="timer-header">
        <div>
          <p className="timer-eyebrow">Work session</p>
          <h1>Time Tracker</h1>
        </div>
        <span className={isPaused ? 'status status-paused' : 'status'}>
          {isPaused ? 'Paused' : 'Running'}
        </span>
      </header>

      <section className="timer-panel" aria-label="Work timer">
        <time className="timer-display" role="timer" aria-live="polite">
          {formatElapsed(elapsed)}
        </time>

        <div className="timer-controls">
          <button
            type="button"
            className="control-button primary"
            onClick={togglePause}
          >
            {isPaused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="control-button" onClick={resetTimer}>
            Reset
          </button>
          <button type="button" className="control-button close" onClick={closeTimer}>
            Close
          </button>
        </div>
      </section>

      {showStartupPrompt && (
        <dialog className="startup-dialog" open aria-labelledby="startup-title">
          <h2 id="startup-title">Start at login?</h2>
          <p>Open this timer whenever you sign in to Windows.</p>
          <div className="dialog-actions">
            <button type="button" onClick={() => chooseStartup(false)}>
              Not now
            </button>
            <button type="button" className="primary" onClick={() => chooseStartup(true)}>
              Start at login
            </button>
          </div>
        </dialog>
      )}
    </main>
  )
}

export default App
