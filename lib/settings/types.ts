export type Statistics = {
  lastMergeTime: string | null
  mergedTabs: number
}

export const DEFAULT_STATISTICS: Statistics = {
  lastMergeTime: null,
  mergedTabs: 0,
}
