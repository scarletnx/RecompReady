/*
 * Checks files of the open run format (docs/format/README.md): each a recomp-run/1 run or a
 * recomp-runs-index/1 index, as .json or .json.gz, against the same schema RecompReady imports with.
 *
 *   pnpm recomp:validate FILE...
 *
 * Each file gets a line: what it is, or each problem with the value it holds. Exit 0 when every
 * file holds, 1 when one does not, 2 for no file named.
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { checkFile } from '@/features/recomp-format/shared/run.schemas'

function said(file: string): boolean {
  let value: unknown
  try {
    const bytes = readFileSync(file)
    const raw = file.endsWith('.gz') ? gunzipSync(bytes) : bytes
    value = JSON.parse(raw.toString('utf8'))
  } catch (error) {
    console.log(`${file}: not read as JSON: ${(error as Error).message}`)
    return false
  }
  const checked = checkFile(value)
  if (!checked.ok) {
    console.log(`${file}: ${checked.problems.length} problem(s)`)
    for (const problem of checked.problems) console.log(`  ${problem}`)
    return false
  }
  if (checked.format === 'recomp-runs-index/1') {
    console.log(
      `${file}: ${checked.format} of ${checked.index.project}, ${checked.index.runs.length} run(s)`,
    )
    return true
  }
  const run = checked.run
  const build = run.build.kind === 'pr' ? `PR #${run.build.pr}` : run.build.kind
  const what =
    run.kind === 'suite'
      ? `${run.suite.name} ${run.suite.version}, ${run.suite.cases.length} case(s)`
      : `game ${run.game.key}`
  console.log(
    `${file}: ${checked.format} ${run.id} of ${run.project}, ${build} at ${run.build.commit}, ${what}`,
  )
  return true
}

const files = process.argv.slice(2)
if (!files.length) {
  console.error(
    'usage: pnpm recomp:validate FILE... (recomp-run/1 or recomp-runs-index/1, .json or .json.gz)',
  )
  process.exit(2)
}
let ok = true
for (const file of files) ok = said(file) && ok
process.exit(ok ? 0 : 1)
