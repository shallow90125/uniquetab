import './App.css'
import { Show, createEffect, createResource, createSignal, onCleanup, onMount } from 'solid-js'

import { formatMessage } from '@/lib/i18n/formatMessage'
import { loadMessages } from '@/lib/i18n/loadMessages'
import { resolveLocale } from '@/lib/i18n/resolveLocale'
import type { Language } from '@/lib/i18n/types'
import { closeOldDuplicatesItem } from '@/lib/settings/closeOldDuplicatesItem'
import { enabledItem } from '@/lib/settings/enabledItem'
import { languageItem } from '@/lib/settings/languageItem'
import { resetStatistics } from '@/lib/settings/resetStatistics'
import { statisticsItem } from '@/lib/settings/statisticsItem'
import { DEFAULT_STATISTICS } from '@/lib/settings/types'
import type { Statistics } from '@/lib/settings/types'
import { formatRelativeTime } from '@/lib/time/formatRelativeTime'

function App() {
  const [enabled, setEnabled] = createSignal(true)
  const [closeOldDuplicates, setCloseOldDuplicates] = createSignal(false)
  const [language, setLanguage] = createSignal<Language | null>(null)
  const [statistics, setStatistics] = createSignal<Statistics>(DEFAULT_STATISTICS)

  const locale = () => {
    const value = language()
    return value === null ? null : resolveLocale(value, browser.i18n.getUILanguage())
  }
  const [messages] = createResource(locale, loadMessages)
  const t = (key: string) => formatMessage(messages() ?? {}, key, [])

  createEffect(() => {
    const value = locale()
    if (value !== null) {
      document.documentElement.lang = value
    }
  })

  const unwatchEnabled = enabledItem.watch((value) => setEnabled(value))
  const unwatchCloseOldDuplicates = closeOldDuplicatesItem.watch((value) =>
    setCloseOldDuplicates(value)
  )
  const unwatchLanguage = languageItem.watch((value) => setLanguage(value))
  const unwatchStatistics = statisticsItem.watch((value) => setStatistics(value))
  onCleanup(() => {
    unwatchEnabled()
    unwatchCloseOldDuplicates()
    unwatchLanguage()
    unwatchStatistics()
  })

  onMount(async () => {
    setEnabled(await enabledItem.getValue())
    setCloseOldDuplicates(await closeOldDuplicatesItem.getValue())
    setLanguage(await languageItem.getValue())
    setStatistics(await statisticsItem.getValue())
  })

  const handleToggle = async (next: boolean) => {
    setEnabled(next)
    try {
      await enabledItem.setValue(next)
    } catch {
      setEnabled(await enabledItem.getValue())
      alert(t('settingsUpdateFailed'))
    }
  }

  const handleCloseOldDuplicatesToggle = async (next: boolean) => {
    setCloseOldDuplicates(next)
    try {
      await closeOldDuplicatesItem.setValue(next)
    } catch {
      setCloseOldDuplicates(await closeOldDuplicatesItem.getValue())
      alert(t('settingsUpdateFailed'))
    }
  }

  const handleLanguageChange = async (next: Language) => {
    setLanguage(next)
    try {
      await languageItem.setValue(next)
    } catch {
      setLanguage(await languageItem.getValue())
      alert(t('settingsUpdateFailed'))
    }
  }

  const handleReset = async () => {
    if (!confirm(t('confirmResetStatistics'))) {
      return
    }
    try {
      await resetStatistics()
    } catch {
      alert(t('statisticsResetFailed'))
    }
  }

  const lastMergeLabel = () => {
    const value = statistics().lastMergeTime
    const currentLocale = locale()
    if (value === null || currentLocale === null) {
      return '-'
    }
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      return '-'
    }
    return formatRelativeTime(date, new Date(), currentLocale)
  }

  return (
    <Show when={messages()}>
      <div class='container'>
        <header>
          <h1>{t('extName')}</h1>
          <p class='subtitle'>{t('popupSubtitle')}</p>
        </header>

        <main>
          <div class='setting-item'>
            <div class='setting-info'>
              <h2>{t('enabledTitle')}</h2>
              <p class='description'>{t('enabledDescription')}</p>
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
              <h2>{t('closeOldDuplicatesTitle')}</h2>
              <p class='description'>{t('closeOldDuplicatesDescription')}</p>
            </div>
            <label class='toggle-switch'>
              <input
                type='checkbox'
                checked={closeOldDuplicates()}
                disabled={!enabled()}
                onChange={(event) =>
                  void handleCloseOldDuplicatesToggle(event.currentTarget.checked)
                }
              />
              <span class='slider' />
            </label>
          </div>

          <div class='setting-item'>
            <div class='setting-info'>
              <h2>{t('languageTitle')}</h2>
            </div>
            <select
              class='language-select'
              value={language() ?? 'auto'}
              onChange={(event) => void handleLanguageChange(event.currentTarget.value as Language)}
            >
              <option value='auto'>{t('languageAuto')}</option>
              <option value='en'>English</option>
              <option value='ja'>日本語</option>
            </select>
          </div>

          <div class='divider' />

          <div class='statistics'>
            <h3>{t('statisticsTitle')}</h3>
            <div class='stat-item'>
              <span class='stat-label'>{t('mergedTabsLabel')}</span>
              <span class='stat-value'>{statistics().mergedTabs}</span>
            </div>
            <div class='stat-item'>
              <span class='stat-label'>{t('lastMergeTimeLabel')}</span>
              <span class='stat-value'>{lastMergeLabel()}</span>
            </div>
            <button class='reset-btn' type='button' onClick={() => void handleReset()}>
              {t('resetStatistics')}
            </button>
          </div>
        </main>

        <footer>
          <p class='version'>
            {formatMessage(messages() ?? {}, 'version', [browser.runtime.getManifest().version])}
          </p>
        </footer>
      </div>
    </Show>
  )
}

export default App
