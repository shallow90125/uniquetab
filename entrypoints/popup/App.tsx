import './App.css'
import { For, Show, createEffect, createResource, createSignal, onCleanup, onMount } from 'solid-js'
import type { WxtStorageItem } from 'wxt/utils/storage'

import { formatMessage } from '@/lib/i18n/formatMessage'
import { loadMessages } from '@/lib/i18n/loadMessages'
import { resolveLocale } from '@/lib/i18n/resolveLocale'
import type { Language } from '@/lib/i18n/types'
import { closeOldDuplicatesItem } from '@/lib/settings/closeOldDuplicatesItem'
import { closeOldDuplicatesMatchLevelItem } from '@/lib/settings/closeOldDuplicatesMatchLevelItem'
import { languageItem } from '@/lib/settings/languageItem'
import { mergeIntoPinnedItem } from '@/lib/settings/mergeIntoPinnedItem'
import { pinnedMatchLevelItem } from '@/lib/settings/pinnedMatchLevelItem'
import { resetStatistics } from '@/lib/settings/resetStatistics'
import { statisticsItem } from '@/lib/settings/statisticsItem'
import { DEFAULT_STATISTICS } from '@/lib/settings/types'
import type { Statistics } from '@/lib/settings/types'
import { formatRelativeTime } from '@/lib/time/formatRelativeTime'
import type { MatchLevel } from '@/lib/url/types'

const MATCH_LEVEL_MESSAGES: Record<MatchLevel, string> = {
  fragment: 'matchLevelFragment',
  origin: 'matchLevelOrigin',
  path: 'matchLevelPath',
  query: 'matchLevelQuery',
}

const MATCH_LEVELS: MatchLevel[] = ['origin', 'path', 'query', 'fragment']

function App() {
  const [mergeIntoPinned, setMergeIntoPinned] = createSignal(true)
  const [pinnedMatchLevel, setPinnedMatchLevel] = createSignal<MatchLevel>('query')
  const [closeOldDuplicates, setCloseOldDuplicates] = createSignal(false)
  const [closeOldDuplicatesMatchLevel, setCloseOldDuplicatesMatchLevel] =
    createSignal<MatchLevel>('fragment')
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

  const unwatchers = [
    mergeIntoPinnedItem.watch((value) => setMergeIntoPinned(value)),
    pinnedMatchLevelItem.watch((value) => setPinnedMatchLevel(value)),
    closeOldDuplicatesItem.watch((value) => setCloseOldDuplicates(value)),
    closeOldDuplicatesMatchLevelItem.watch((value) => setCloseOldDuplicatesMatchLevel(value)),
    languageItem.watch((value) => setLanguage(value)),
    statisticsItem.watch((value) => setStatistics(value)),
  ]
  onCleanup(() => {
    for (const unwatch of unwatchers) {
      unwatch()
    }
  })

  onMount(async () => {
    setMergeIntoPinned(await mergeIntoPinnedItem.getValue())
    setPinnedMatchLevel(await pinnedMatchLevelItem.getValue())
    setCloseOldDuplicates(await closeOldDuplicatesItem.getValue())
    setCloseOldDuplicatesMatchLevel(await closeOldDuplicatesMatchLevelItem.getValue())
    setLanguage(await languageItem.getValue())
    setStatistics(await statisticsItem.getValue())
  })

  const updateSetting = async <T,>(
    item: WxtStorageItem<T, Record<string, unknown>>,
    apply: (value: T) => void,
    next: T
  ) => {
    apply(next)
    try {
      await item.setValue(next)
    } catch {
      apply(await item.getValue())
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
              <h2>{t('mergeIntoPinnedTitle')}</h2>
              <p class='description'>{t('mergeIntoPinnedDescription')}</p>
            </div>
            <label class='toggle-switch'>
              <input
                type='checkbox'
                checked={mergeIntoPinned()}
                onChange={(event) =>
                  void updateSetting(
                    mergeIntoPinnedItem,
                    (value) => setMergeIntoPinned(value),
                    event.currentTarget.checked
                  )
                }
              />
              <span class='slider' />
            </label>
          </div>
          <details class='advanced' classList={{ disabled: !mergeIntoPinned() }}>
            <summary>{t('advancedSettings')}</summary>
            <label class='advanced-item'>
              <span>{t('matchLevelLabel')}</span>
              <select
                class='select'
                value={pinnedMatchLevel()}
                disabled={!mergeIntoPinned()}
                onChange={(event) =>
                  void updateSetting(
                    pinnedMatchLevelItem,
                    (value) => setPinnedMatchLevel(value),
                    event.currentTarget.value as MatchLevel
                  )
                }
              >
                <For each={MATCH_LEVELS}>
                  {(level) => <option value={level}>{t(MATCH_LEVEL_MESSAGES[level])}</option>}
                </For>
              </select>
            </label>
          </details>

          <div class='setting-item'>
            <div class='setting-info'>
              <h2>{t('closeOldDuplicatesTitle')}</h2>
              <p class='description'>{t('closeOldDuplicatesDescription')}</p>
            </div>
            <label class='toggle-switch'>
              <input
                type='checkbox'
                checked={closeOldDuplicates()}
                onChange={(event) =>
                  void updateSetting(
                    closeOldDuplicatesItem,
                    (value) => setCloseOldDuplicates(value),
                    event.currentTarget.checked
                  )
                }
              />
              <span class='slider' />
            </label>
          </div>
          <details class='advanced' classList={{ disabled: !closeOldDuplicates() }}>
            <summary>{t('advancedSettings')}</summary>
            <label class='advanced-item'>
              <span>{t('matchLevelLabel')}</span>
              <select
                class='select'
                value={closeOldDuplicatesMatchLevel()}
                disabled={!closeOldDuplicates()}
                onChange={(event) =>
                  void updateSetting(
                    closeOldDuplicatesMatchLevelItem,
                    (value) => setCloseOldDuplicatesMatchLevel(value),
                    event.currentTarget.value as MatchLevel
                  )
                }
              >
                <For each={MATCH_LEVELS}>
                  {(level) => <option value={level}>{t(MATCH_LEVEL_MESSAGES[level])}</option>}
                </For>
              </select>
            </label>
          </details>

          <div class='setting-item'>
            <div class='setting-info'>
              <h2>{t('languageTitle')}</h2>
            </div>
            <select
              class='select'
              value={language() ?? 'auto'}
              onChange={(event) =>
                void updateSetting(
                  languageItem,
                  (value) => setLanguage(value),
                  event.currentTarget.value as Language
                )
              }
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
