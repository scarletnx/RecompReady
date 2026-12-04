'use client'

import { useEffect, useState } from 'react'
import { SeriesLineChart, type LineSeries } from '@/components/ui/charts/SeriesLineChart'
import type { Group, RunRow } from '../shared/compare'
import type { PrRuns as PrRunsData } from '../shared/pr'

const PR_COLORS = ['#b45309', '#d97706', '#f59e0b', '#fbbf24']
const MAIN_COLORS = ['#1d4ed8', '#3b82f6', '#60a5fa', '#93c5fd']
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

// a series over a run's time, its x the seconds padded so that they sort as numbers
function overTime(
  name: string,
  color: string,
  values: number[],
  step: number,
  unit: string,
): LineSeries {
  return {
    name,
    color,
    points: values.map((y, i) => ({
      x: (i * step).toFixed(1).padStart(9, ' '), // spaces sort before digits, and SVG text drops them
      y,
      label: `${name}: ${y.toFixed(1)}${unit} at ${(i * step).toFixed(1)} s`,
    })),
  }
}

function GroupBlock({ group, pr }: { group: Group; pr: number }) {
  const sides = [
    ...group.main.map((r, i) => ({
      name: `main ${short(r.build.commit)} r${r.round ?? i + 1}`,
      r,
      color: MAIN_COLORS[i % 4],
    })),
    ...group.pr.map((r, i) => ({ name: `PR r${r.round ?? i + 1}`, r, color: PR_COLORS[i % 4] })),
  ]
  const cpu = sides.filter((s) => s.r.cpu)
  const fps = sides.filter((s) => s.r.fps.length && s.r.fpsWindow)
  const faster = group.timed.filter((t) => t.verdict === 'faster').length
  const slower = group.timed.length - faster
  return (
    <section className="space-y-4 rounded-xl border p-5">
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
      {(fps.length > 0 || cpu.length > 0) && (
        <p className="text-sm text-muted-foreground">
          Each chart runs by the seconds into the run.
        </p>
      )}
      {fps.length > 0 && (
        <SeriesLineChart
          series={fps.map((s) =>
            overTime(s.name, s.color, s.r.fps, s.r.fpsWindow as number, ' fps'),
          )}
          yLabel="fps (higher is better)"
          yMin={0}
        />
      )}
      {cpu.length > 0 && (
        <SeriesLineChart
          series={cpu.map((s) =>
            overTime(s.name, s.color, s.r.cpu!.process, s.r.cpu!.interval, '%'),
          )}
          yLabel="CPU % of one core"
          yMin={0}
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
