import { type Metadata } from 'next'
import Link from 'next/link'
import { RECOMP_TYPE_ORDER, RECOMP_TYPES } from '@/features/recomp/types'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'About',
  'What RecompReady is, how its levels are computed, and the project it is a fork of.',
  '/about',
)

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">About RecompReady</h1>
        <p className="text-muted-foreground">
          RecompReady tracks how far recompilation projects get: each report is one project, one
          source platform, one host and one version of a game, at a level computed from a run or a
          player&apos;s report, never set by hand. The{' '}
          <Link className="underline" href="/progress">
            progress page
          </Link>{' '}
          charts it per platform and per project, build after build.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Kinds of projects</h2>
        <dl className="space-y-3 text-sm">
          {RECOMP_TYPE_ORDER.map((t) => (
            <div key={t}>
              <dt className="font-medium">{RECOMP_TYPES[t].label}</dt>
              <dd className="text-muted-foreground">{RECOMP_TYPES[t].definition}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">
          A project is listed with its public facts until its own people report: its name, kind,
          platforms, what it makes programs for and where its source is.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Credits</h2>
        <p>
          RecompReady is a fork of{' '}
          <a className="underline" href="https://github.com/Producdevity/EmuReady">
            EmuReady
          </a>
          , made by Producdevity and its contributors, whose site, data model and code it runs on.
          Like EmuReady, it is free software under the{' '}
          <a className="underline" href="https://www.gnu.org/licenses/gpl-3.0.html">
            GNU General Public License, version 3 or later
          </a>
          . What RecompReady adds: the recompilation kinds, the Recompiles level, the progress page
          and the importer of automated runs.
        </p>
        <p className="text-sm text-muted-foreground">
          RecompReady is not EmuReady and EmuReady does not run it; reports here are not
          EmuReady&apos;s. No project&apos;s logo is used here.
        </p>
      </section>
    </div>
  )
}
