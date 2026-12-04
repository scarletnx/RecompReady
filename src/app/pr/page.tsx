import { type Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { loadPrList } from '@/features/recomp-format/server/load'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Pull requests',
  "Each project's pull requests whose builds ran its tests, each set beside main's runs on the same machines.",
  '/pr',
)

const when = (iso: string) => iso.replace('T', ' ').replace(/:\d\dZ$/, ' UTC')

export default async function PrListPage() {
  // Rendered per request: runs come in every 10 minutes
  await connection()
  const projects = await loadPrList()
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-8 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Pull requests</h1>
        <p className="text-muted-foreground">
          The runs projects send in the{' '}
          <a
            className="underline"
            href="https://github.com/scarletnx/RecompReady/blob/recompready/docs/format/README.md"
          >
            open run format
          </a>
          , by pull request; each page sets them beside main&apos;s.
        </p>
      </header>
      {projects.length === 0 && (
        <p className="text-muted-foreground">No project sends its runs yet.</p>
      )}
      {projects.map((p) => (
        <section key={p.project} className="space-y-3 rounded-xl border p-5">
          <h2 className="text-xl font-semibold">{p.emulator}</h2>
          <p className="text-sm text-muted-foreground">
            {p.main
              ? `main's newest run: ${p.main.commit.slice(0, 7)}, at ${when(p.main.last)}`
              : 'no run of main yet'}
          </p>
          {p.prs.length === 0 ? (
            <p className="text-sm">No pull request has runs yet.</p>
          ) : (
            <ul className="list-disc pl-6">
              {p.prs.map((x) => (
                <li key={x.pr}>
                  <Link className="underline" href={`/pr/${p.project}/${x.pr}`}>
                    #{x.pr}
                  </Link>
                  : {x.runs} run(s), the newest at {when(x.last)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
