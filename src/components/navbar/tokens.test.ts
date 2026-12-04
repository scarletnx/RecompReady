import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { navbarItems } from './data'

// The navbar and the footer wear the reader's SWS theme through the tokens (globals.css), never one of Tailwind's
// palette colours, which no theme changes. The Ko-fi and Patreon buttons keep their brands' own colours.
const PALETTE =
  /(?:^|[\s'"`:])(?:bg|text|border|ring|outline|shadow|from|via|to|fill|stroke|placeholder|divide)-(?:white|black|(?:gray|slate|zinc|neutral|stone|blue|indigo|purple|violet|pink|red|rose|green|emerald|orange|amber|yellow|sky|cyan|teal|lime|fuchsia)-\d{2,3})(?:\/\d+)?(?=[\s'"`]|$)/gm

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  )

describe('the navbar and the footer', () => {
  it('take their colours from the theme', () => {
    const found = ['src/components/navbar', 'src/components/footer']
      .flatMap(files)
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, i) =>
            [...line.matchAll(PALETTE)].map((m) => `${file}:${i + 1}: ${m[0].trim()}`),
          ),
      )
    expect(found).toEqual([])
  })

  it('list the pull requests', () => {
    expect(navbarItems).toContainEqual({ href: '/pr', label: 'Pull requests' })
  })
})
