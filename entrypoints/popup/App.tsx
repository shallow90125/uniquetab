import './App.css'
import { createSignal, onCleanup, onMount } from 'solid-js'

import { closeOldDuplicatesItem } from '@/lib/settings/closeOldDuplicatesItem'
import { enabledItem } from '@/lib/settings/enabledItem'
import { resetStatistics } from '@/lib/settings/resetStatistics'
import { statisticsItem } from '@/lib/settings/statisticsItem'
import { DEFAULT_STATISTICS } from '@/lib/settings/types'
import type { Statistics } from '@/lib/settings/types'
import { formatRelativeTime } from '@/lib/time/formatRelativeTime'

function App() {
  const [enabled, setEnabled] = createSignal(true)
  const [closeOldDuplicates, setCloseOldDuplicates] = createSignal(false)
  const [statistics, setStatistics] = createSignal<Statistics>(DEFAULT_STATISTICS)

  const unwatchEnabled = enabledItem.watch((value) => setEnabled(value))
  const unwatchCloseOldDuplicates = closeOldDuplicatesItem.watch((value) =>
    setCloseOldDuplicates(value)
  )
  const unwatchStatistics = statisticsItem.watch((value) => setStatistics(value))
  onCleanup(() => {
    unwatchEnabled()
    unwatchCloseOldDuplicates()
    unwatchStatistics()
  })

  onMount(async () => {
    setEnabled(await enabledItem.getValue())
    setCloseOldDuplicates(await closeOldDuplicatesItem.getValue())
    setStatistics(await statisticsItem.getValue())
  })

  const handleToggle = async (next: boolean) => {
    setEnabled(next)
    try {
      await enabledItem.setValue(next)
    } catch {
      setEnabled(await enabledItem.getValue())
      alert(browser.i18n.getMessage('settingsUpdateFailed'))
    }
  }

  const handleCloseOldDuplicatesToggle = async (next: boolean) => {
    setCloseOldDuplicates(next)
    try {
      await closeOldDuplicatesItem.setValue(next)
    } catch {
      setCloseOldDuplicates(await closeOldDuplicatesItem.getValue())
      alert(browser.i18n.getMessage('settingsUpdateFailed'))
    }
  }

  const handleReset = async () => {
    if (!confirm(browser.i18n.getMessage('confirmResetStatistics'))) {
      return
    }
    try {
      await resetStatistics()
    } catch {
      alert(browser.i18n.getMessage('statisticsResetFailed'))
    }
  }

  const lastMergeLabel = () => {
    const value = statistics().lastMergeTime
    if (value === null) {
      return '-'
    }
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      return '-'
    }
    return formatRelativeTime(date, new Date(), browser.i18n.getUILanguage())
  }

  return (
    <div class='container'>
      <header>
        <h1>{browser.i18n.getMessage('extName')}</h1>
        <p class='subtitle'>{browser.i18n.getMessage('popupSubtitle')}</p>
      </header>

      <main>
        <div class='setting-item'>
          <div class='setting-info'>
            <h2>{browser.i18n.getMessage('enabledTitle')}</h2>
            <p class='description'>{browser.i18n.getMessage('enabledDescription')}</p>
          </div>
          <label class='toggle-switch'>
            <input
              type='checkbox'
              checked={enabled()}
              onChange={(event) => void handleToggle(event.currentTarget.checked)}
            />
            <span class='slider' />
          </label>
        </div>

        <div class='setting-item' classList={{ disabled: !enabled() }}>
          <div class='setting-info'>
            <h2>{browser.i18n.getMessage('closeOldDuplicatesTitle')}</h2>
            <p class='description'>{browser.i18n.getMessage('closeOldDuplicatesDescription')}</p>
          </div>
          <label class='toggle-switch'>
            <input
              type='checkbox'
              checked={closeOldDuplicates()}
              disabled={!enabled()}
              onChange={(event) => void handleCloseOldDuplicatesToggle(event.currentTarget.checked)}
            />
            <span class='slider' />
          </label>
        </div>

        <div class='divider' />

        <div class='statistics'>
          <h3>{browser.i18n.getMessage('statisticsTitle')}</h3>
          <div class='stat-item'>
            <span class='stat-label'>{browser.i18n.getMessage('mergedTabsLabel')}</span>
            <span class='stat-value'>{statistics().mergedTabs}</span>
          </div>
          <div class='stat-item'>
            <span class='stat-label'>{browser.i18n.getMessage('lastMergeTimeLabel')}</span>
            <span class='stat-value'>{lastMergeLabel()}</span>
          </div>
          <button class='reset-btn' type='button' onClick={() => void handleReset()}>
            {browser.i18n.getMessage('resetStatistics')}
          </button>
        </div>
      </main>

      <footer>
        <p class='version'>
          {browser.i18n.getMessage('version', browser.runtime.getManifest().version)}
        </p>
      </footer>
    </div>
  )
}

export default App
