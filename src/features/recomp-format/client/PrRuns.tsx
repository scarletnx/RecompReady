'use client'

import { useEffect, useMemo, useState } from 'react'
import { CaseStrip, ChangeDotPlot, ResultBars, type TimeLine, TimeSeries } from './RunCharts'
import { changesOf } from '../shared/charts'
import type { Group, RunRow, Timed } from '../shared/compare'
import type { PrRuns as PrRunsData } from '../shared/pr'
const VERDICT = {
  faster: 'faster',
  slower: 'slower',
  same: 'the same within the noise',
  'one round': 'not judged: a side has one round, so no noise band',
} as const

const short = (commit: string) => commit.slice(0, 7)
const when = (iso: string) => iso.replace('T', ' ').replace(/:\d\dZ$/, ' UTC')
const num = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined ? '' : v.toFixed(digits)

// The pull request's runs beside main's, fetched from /api/runs/pr and drawn here, in the browser
export function PrRuns({ project, pr }: { project: string; pr: number }) {
  const [data, setData] = useState<PrRunsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    fetch(`/api/runs/pr?project=${encodeURIComponent(project)}&pr=${pr}`)
      .then(async (res) => {
        const body = await res.json()
        if (!live) return
        if (res.ok) setData(body as PrRunsData)
        else
          setError(
            (body as { error?: string }).error ?? `the runs could not be read (${res.status})`,
          )
      })
      .catch((e: Error) => live && setError(`the runs could not be read: ${e.message}`))
    return () => {
      live = false
    }
  }, [project, pr])
  if (error) return <p className="text-destructive">{error}</p>
  if (!data) return <p className="text-muted-foreground">Reading the runs...</p>
  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">
        {data.emulator}, pull request{' '}
        {data.repo ? (
          <a className="underline" href={`${data.repo}/pull/${data.pr}`}>
            #{data.pr}
          </a>
        ) : (
          `#${data.pr}`
        )}
        {data.head ? `, its newest run of ${short(data.head)}` : ''}. Each machine and subject is
        set beside every run of main&apos;s newest commit that ran it at or before this pull
        request&apos;s last run. Each run&apos;s values are shown in the order the runs ran.
      </p>
      {data.groups.map((g) => (
        <GroupBlock key={`${g.machineKey}|${g.subjectKey}`} group={g} pr={data.pr} />
      ))}
    </div>
  )
}

function RunsTable({ group, pr }: { group: Group; pr: number }) {
  const rows: [string, RunRow, Record<string, number> | undefined][] = [
    ...group.main.map((r, i): [string, RunRow, Record<string, number> | undefined] => [
      'main',
      r,
      group.counts.main[i],
    ]),
    ...group.pr.map((r, i): [string, RunRow, Record<string, number> | undefined] => [
      `PR #${pr}`,
      r,
      group.counts.pr[i],
    ]),
  ]
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="pr-3">Build</th>
            <th className="pr-3">Commit</th>
            <th className="pr-3">Ran at</th>
            <th className="pr-3">Round</th>
            <th className="pr-3">Seconds</th>
            <th className="pr-3">Outcome</th>
            <th className="pr-3">
              {group.kind === 'suite'
                ? 'Pass / fail / skip / crash'
                : 'Median fps (higher is better)'}
            </th>
            <th className="pr-3">Run</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([side, r, c]) => (
            <tr key={r.id} className="border-t">
              <td className="pr-3">{side}</td>
              <td className="pr-3 font-mono">{short(r.build.commit)}</td>
              <td className="pr-3">{when(r.ranAt)}</td>
              <td className="pr-3">{r.round ?? ''}</td>
              <td className="pr-3">{num(r.seconds)}</td>
              <td className="pr-3">{r.outcome}</td>
              <td className="pr-3">
                {group.kind === 'suite' && c
                  ? `${c.pass} / ${c.fail} / ${c.skip} / ${c.crash}`
                  : num(medianOf(r.fps))}
              </td>
              <td className="pr-3">
                {r.source ? (
                  <a className="underline" href={r.source}>
                    {r.id}
                  </a>
                ) : (
                  r.id
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function medianOf(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

// Each run of a side by its round when the side's rounds are all given and apart, else by its place in time
export function runNames(side: 'main' | 'pr', runs: RunRow[]): string[] {
  const rounds = runs.map((r) => r.round)
  const apart = rounds.every((r) => r !== null) && new Set(rounds).size === rounds.length
  return runs.map((r, i) => `${side === 'main' ? 'main' : 'PR'} r${apart ? r.round : i + 1}`)
}

// Each run of a side as a line over its time, when it has the samples
function linesOf(
  sides: { side: 'main' | 'pr'; runs: RunRow[] }[],
  pick: (r: RunRow) => { interval: number; values: number[] } | null,
): TimeLine[] {
  return sides.flatMap(({ side, runs }) => {
    const names = runNames(side, runs)
    return runs.flatMap((r, i) => {
      const got = pick(r)
      if (!got || !got.values.length) return []
      return [
        {
          label: names[i],
          side,
          round: i,
          interval: got.interval,
          values: got.values,
        },
      ]
    })
  })
}

export function GroupBlock({ group, pr }: { group: Group; pr: number }) {
  const sides = [
    { side: 'main' as const, runs: group.main },
    { side: 'pr' as const, runs: group.pr },
  ]
  const fps = linesOf(sides, (r) =>
    r.fps.length && r.fpsWindow ? { interval: r.fpsWindow, values: r.fps } : null,
  )
  const cpu = linesOf(sides, (r) =>
    r.cpu ? { interval: r.cpu.interval, values: r.cpu.process } : null,
  )
  const memory = linesOf(sides, (r) =>
    r.memory ? { interval: r.memory.interval, values: r.memory.rss } : null,
  )
  const { changes, noBase } = useMemo(() => changesOf(group.timedAll), [group.timedAll])
  // the strip shows the case picked on the dot plot; before a pick, the largest change past the noise, else the
  // largest change
  const [picked, setPicked] = useState<Timed | null>(null)
  const judged = changes.filter((c) => c.verdict === 'faster' || c.verdict === 'slower')
  const largest = (from: typeof changes) =>
    from.reduce<(typeof changes)[number] | null>(
      (a, c) => (!a || Math.abs(c.change) > Math.abs(a.change) ? c : a),
      null,
    )
  const shown = picked ?? largest(judged)?.timed ?? largest(changes)?.timed ?? null
  const faster = group.timed.filter((t) => t.verdict === 'faster').length
  const slower = group.timed.length - faster
  return (
    <section className="space-y-5 rounded-xl border p-5">
      <h2 className="text-xl font-semibold">{group.subjectLabel}</h2>
      <p className="text-sm text-muted-foreground">{group.machineLabel}</p>
      <p className="text-sm">Main: {group.mainWhy}.</p>
      {group.oneRound && group.main.length > 0 && (
        <p className="text-sm">
          A side has one round: no noise band, so no timed case and no frame rate is called faster
          or slower.
        </p>
      )}
      <RunsTable group={group} pr={pr} />
      {group.kind === 'suite' && group.main.length > 0 && (
        <ul className="list-disc pl-6 text-sm">
          <li>{group.changed.length} case(s) changed result</li>
          <li>
            {`timed cases: ${faster} faster, ${slower} slower, ${group.timedSame} the same within the noise, ` +
              `${group.timedOneRound} not judged as a side has one round (ms, lower is better; faster or ` +
              "slower only when each side has 2 runs or more and no run of one side overlaps the other's)"}
          </li>
          {group.unstable.length > 0 && (
            <li>{group.unstable.length} case(s) unstable within a side</li>
          )}
        </ul>
      )}
      {group.kind === 'suite' && (
        <ResultBars
          runs={[
            ...group.main.map((r, i) => ({
              label: `${runNames('main', group.main)[i]} (${r.id})`,
              counts: group.counts.main[i],
            })),
            ...group.pr.map((r, i) => ({
              label: `${runNames('pr', group.pr)[i]} (${r.id})`,
              counts: group.counts.pr[i],
            })),
          ]}
        />
      )}
      {changes.length > 0 && (
        <ChangeDotPlot
          changes={changes}
          noBase={noBase.length}
          pr={pr}
          selected={shown}
          onSelect={setPicked}
        />
      )}
      {shown && <CaseStrip timed={shown} pr={pr} />}
      {group.changed.length > 0 && (
        <CaseTable
          head={['Case', 'main', `PR #${pr}`]}
          rows={group.changed.map((c) => [`${c.suite}: ${c.name}`, c.main, c.pr])}
        />
      )}
      {group.timed.length > 0 && (
        <CaseTable
          head={['Timed case', 'main, each run (ms)', `PR #${pr}, each run (ms)`, 'PR is']}
          rows={group.timed.map((t) => [
            `${t.suite}: ${t.name}`,
            t.main.map((v) => v.toFixed(3)).join(', '),
            t.pr.map((v) => v.toFixed(3)).join(', '),
            VERDICT[t.verdict],
          ])}
        />
      )}
      {group.unstable.length > 0 && (
        <CaseTable
          head={['Unstable case', 'Side', 'Results']}
          rows={group.unstable.map((u) => [
            `${u.suite}: ${u.name}`,
            u.side === 'pr' ? `PR #${pr}` : 'main',
            u.results.join(', '),
          ])}
        />
      )}
      {group.fps && group.main.length > 0 && (
        <p className="text-sm">
          Frames a second, the median of each run (higher is better): main{' '}
          {group.fps.main.map((v) => num(v)).join(', ')}; PR{' '}
          {group.fps.pr.map((v) => num(v)).join(', ')}. PR is {VERDICT[group.fps.verdict]}.
        </p>
      )}
      {fps.length > 0 && (
        <TimeSeries
          label="Frames a second over each run (higher is better)"
          unit=" fps"
          lines={fps}
        />
      )}
      {cpu.length > 0 && (
        <TimeSeries
          label="CPU over each run, % of one core (lower is better for the same work)"
          unit="%"
          lines={cpu}
        />
      )}
      {memory.length > 0 && (
        <TimeSeries
          label="Memory over each run, resident MiB (lower is better)"
          unit=" MiB"
          lines={memory}
        />
      )}
    </section>
  )
}

function CaseTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            {head.map((h) => (
              <th key={h} className="pr-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t">
              {r.map((cell, i) => (
                <td key={i} className="pr-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
