import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Next's SWC (16.2) drops the space a JSX text opens with after an expression when the text runs over more than one
// line and holds an entity: `{n} not judged ...\n ... other&apos;s)` renders "0not judged". The tests' own compiler
// keeps it, so only this scan sees it; such a sentence is written as one string instead.
const CUT = /\}( [^<>{}]*\n[^<>{}]*&[a-zA-Z#0-9]+;[^<>{}]*)(?=[<{])/g

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sources(join(dir, entry.name))
      : entry.name.endsWith('.tsx')
        ? [join(dir, entry.name)]
        : [],
  )

const cuts = (text: string) =>
  [...text.matchAll(CUT)].map((m) => text.slice(0, m.index).split('\n').length)

describe("JSX text after an expression keeps its space under Next's compiler", () => {
  it('finds the text it would cut', () => {
    expect(cuts('<li>\n  {n} not judged (ms;\n  the other&apos;s)\n</li>')).toEqual([2])
    expect(cuts('<li>\n  {n} not judged (ms;\n  the others)\n</li>')).toEqual([])
    expect(cuts('<li>{n} not the other&apos;s</li>')).toEqual([])
  })

  it('has none in the app', () => {
    const found = sources('src').flatMap((file) =>
      cuts(readFileSync(file, 'utf8')).map((line) => `${file}:${line}`),
    )
    expect(found).toEqual([])
  })
})
