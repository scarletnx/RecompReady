import { type Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { LevelStackChart } from '@/components/ui/charts/LevelStackChart'
import { SeriesLineChart } from '@/components/ui/charts/SeriesLineChart'
import { RECOMP_TYPE_ORDER, RECOMP_TYPES } from '@/features/recomp/types'
import {
  loadProgressSections,
  loadProjects,
  type ProjectFacts,
} from '@/features/scarlet-progress/load'
import {
  LEVEL_COLORS,
  LEVEL_LABELS,
  LEVELS,
  type ProjectBlock as ProjectBlockData,
  type SystemSection,
} from '@/features/scarlet-progress/progress'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Progress',
  'Compatibility and performance of recompilation projects over builds, per platform and per project, from automated runs and player reports.',
  '/progress',
)

const BANDS = LEVELS.map((l) => ({ key: l, label: LEVEL_LABELS[l], color: LEVEL_COLORS[l] }))
const HOST_NAMES = { pc: 'PC', handheld: 'Phone' } as const

const LEVEL_RULES: [string, string][] = [
  ['Nothing', 'no frame drawn, and nothing says the game ran'],
  ['Recompiles', 'no frame drawn, but the recompiled game ran'],
  ['Boots', 'frames drawn for less than 60 s'],
  ['Menus', 'frames drawn for 60 s to 5 minutes'],
  [
    'In-game',
    'frames drawn for 5 minutes or more, or a nightly run from a gameplay save state drew all its frames',
  ],
  ['Playable', 'in-game at a median of 30 fps or more'],
  ['Perfect', 'playable, and the run logged no failure and nothing missed'],
]

export default async function ProgressPage() {
  // Rendered per request: the records change with every import, so nothing of it is prerendered at build.
  await connection()
  const [sections, projects] = await Promise.all([loadProgressSections(), loadProjects()])
  const facts = new Map(projects.map((p) => [p.name, p]))
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">Progress</h1>
        <p className="text-muted-foreground">
          Every number here comes from a run or a report: the nightly runner&apos;s runs of
          Amberlith and of one game per project, and Tracer&apos;s player reports. A level is
          computed from that evidence, never set by hand. Charts take the builds of main and the
          nightlies (and main with the pull requests it needs to run a suite, named as main+#N); a
          branch&apos;s report is listed below them and not charted.
        </p>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {LEVEL_RULES.map(([name, rule]) => (
            <div key={name} className="flex gap-2">
              <dt className="font-medium">{name}</dt>
              <dd className="text-muted-foreground">{rule}</dd>
            </div>
          ))}
        </dl>
      </header>
      <Projects projects={projects} />
      {sections.length === 0 && <p className="text-muted-foreground">No records imported yet.</p>}
      {sections.map((s) => (
        <SystemBlock key={s.systemId} section={s} facts={facts} />
      ))}
    </div>
  )
}

function SystemBlock({
  section,
  facts,
}: {
  section: SystemSection
  facts: Map<string, ProjectFacts>
}) {
  return (
    <section
      className="space-y-8 rounded-xl border p-5"
      aria-labelledby={`sys-${section.systemId}`}
    >
      <h2 id={`sys-${section.systemId}`} className="text-2xl font-semibold">
        {section.systemName}
      </h2>
      {section.projects.map((p) => (
        <ProjectBlock key={p.emulator} project={p} facts={facts.get(p.emulator)} />
      ))}
      {section.evidence.length > 0 && (
        <details className="space-y-2">
          <summary className="cursor-pointer text-sm font-medium">
            Every report behind these charts ({section.evidence.length})
          </summary>
          <Table
            head={[
              'Build date',
              'Game',
              'Level',
              'Build',
              'Charted',
              'Median fps',
              'Host',
              'From',
              'Report',
            ]}
            rows={section.evidence.map((e) => [
              e.buildDate,
              e.game,
              LEVEL_LABELS[e.level],
              `${e.branch} ${e.build}`,
              e.charted ? 'yes' : 'no, a branch',
              e.fps === null ? '' : e.fps.toFixed(1),
              `${HOST_NAMES[e.hostKind]}: ${e.host}`,
              e.source,
              <Link
                key={e.listingId}
                className="underline"
                href={
                  e.hostKind === 'pc' ? `/pc-listings/${e.listingId}` : `/listings/${e.listingId}`
                }
              >
                open
              </Link>,
            ])}
          />
        </details>
      )}
    </section>
  )
}

function ProjectBlock({ project, facts }: { project: ProjectBlockData; facts?: ProjectFacts }) {
  return (
    <div className="space-y-6 border-t pt-6 first:border-t-0 first:pt-0">
      <div className="space-y-1">
        <h3 className="text-xl font-semibold">
          {project.emulator}
          {facts && (
            <span className="ml-2 rounded-full border px-2 py-0.5 align-middle text-xs font-medium text-muted-foreground">
              {RECOMP_TYPES[facts.recompType].label}
            </span>
          )}
        </h3>
        {facts?.targets && (
          <p className="text-sm text-muted-foreground">Makes programs for {facts.targets}</p>
        )}
      </div>

      {project.hosts.map((h) => (
        <div key={h.hostKind} className="space-y-6">
          <div className="space-y-2">
            <h4 className="text-lg font-semibold">
              Games by level over builds, {HOST_NAMES[h.hostKind]}
            </h4>
            <p className="text-sm text-muted-foreground">
              Each bar is a build date; a game counts at the best level its newest build up to that
              date reached. Count of games, higher is more.
            </p>
            <LevelStackChart
              bands={BANDS}
              rows={h.levels.map((r) => ({ x: r.date, counts: r.counts }))}
              yLabel="games"
            />
            <Table
              head={['Build date', ...LEVELS.map((l) => LEVEL_LABELS[l]), 'Games']}
              rows={[...h.levels]
                .reverse()
                .map((r) => [r.date, ...LEVELS.map((l) => String(r.counts[l])), String(r.games)])}
            />
          </div>
          {h.fps.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-lg font-semibold">
                Nightly games&apos; frame rate, {HOST_NAMES[h.hostKind]}
              </h4>
              <p className="text-sm text-muted-foreground">
                Median fps of each nightly run, higher is better.
              </p>
              <SeriesLineChart
                series={h.fps}
                yLabel="fps (higher is better)"
                yMin={0}
                unit=" fps"
              />
              <Table
                head={['Game', 'Build date', 'Build', 'Median fps']}
                rows={h.fps.flatMap((s) =>
                  [...s.points]
                    .reverse()
                    .map((p) => [s.name, p.x, p.label.split(' ')[1] ?? '', p.y.toFixed(1)]),
                )}
              />
            </div>
          )}
        </div>
      ))}

      {project.suites.rows.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-lg font-semibold">Amberlith pass rate over builds</h4>
          <p className="text-sm text-muted-foreground">
            Cases passed out of the cases that ran, in percent, higher is better. Baseline columns:
            cases timed against the machine&apos;s own earlier runs, slower and faster past their
            limit.
          </p>
          <SeriesLineChart
            series={project.suites.series}
            yLabel="% passed (higher is better)"
            yMax={100}
            unit="%"
          />
          <Table
            head={[
              'Build date',
              'Emulator, host',
              'Build',
              'Amberlith',
              'Passed',
              'Failed',
              'Skipped',
              '% passed',
              'Baseline (compared / slower / faster)',
              'Source',
            ]}
            rows={project.suites.rows.map((r) => [
              r.buildDate,
              `${r.emulator}, ${r.hostLabel}`,
              `${r.buildBranch ?? ''} ${r.buildCommit}`.trim(),
              r.suiteBuild ?? '',
              String(r.passed),
              String(r.failed),
              String(r.skipped),
              r.rate === null ? 'none ran' : r.rate.toFixed(2),
              r.baseline
                ? `${r.baseline.compared} / ${r.baseline.slower} / ${r.baseline.faster}`
                : 'none',
              r.source,
            ])}
          />
        </div>
      )}
    </div>
  )
}

function Projects({ projects }: { projects: ProjectFacts[] }) {
  return (
    <section className="space-y-4 rounded-xl border p-5" aria-labelledby="projects">
      <h2 id="projects" className="text-2xl font-semibold">
        Projects
      </h2>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {RECOMP_TYPE_ORDER.map((t) => (
          <div key={t}>
            <dt className="font-medium">{RECOMP_TYPES[t].label}</dt>
            <dd className="text-muted-foreground">{RECOMP_TYPES[t].definition}</dd>
          </div>
        ))}
      </dl>
      <Table
        head={['Project', 'Type', 'Platforms', 'Makes programs for', 'Built with', 'Source']}
        rows={projects.map((p) => [
          p.name,
          RECOMP_TYPES[p.recompType].label,
          p.platforms.join(', '),
          p.targets ?? '',
          p.builtWith ?? '',
          p.repositoryUrl ? (
            <a
              key={p.name}
              className="underline"
              href={p.repositoryUrl}
              rel="noreferrer"
              target="_blank"
            >
              {p.repositoryUrl.replace(/^https:\/\//, '')}
            </a>
          ) : (
            ''
          ),
        ])}
      />
    </section>
  )
}

function Table(props: { head: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-muted-foreground">
          <tr>
            {props.head.map((h) => (
              <th key={h} className="whitespace-nowrap border-b px-2 py-1 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row, i) => (
            <tr key={i} className="border-b last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="whitespace-nowrap px-2 py-1 tabular-nums">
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
