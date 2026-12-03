import type { Group } from './compare'

// What the pull request pages are given (server/load.ts)
export interface PrRuns {
  project: string
  emulator: string
  pr: number
  repo: string | null
  head: string | null // the commit the newest run built
  groups: Group[]
}

export interface PrListed {
  project: string
  emulator: string
  prs: { pr: number; runs: number; last: string }[]
  main: { commit: string; last: string } | null
}
