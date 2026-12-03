import { type Metadata } from 'next'
import Link from 'next/link'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { RECOMP_TYPE_ORDER, RECOMP_TYPES } from '@/features/recomp/types'
import { generatePageMetadata, generateStructuredData } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Home',
  'Compatibility and progress of recompilation projects, per platform and per project.',
  '/',
)

export default function Page() {
  const websiteData = generateStructuredData('WebSite', {
    name: 'RecompReady',
    description: 'Compatibility and progress of recompilation projects',
  })

  return (
    <PageWithMetadata structuredData={[websiteData]}>
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <header className="space-y-4">
          <h1 className="text-4xl font-bold">RecompReady</h1>
          <p className="text-lg text-muted-foreground">
            How far each recompilation project gets, per platform and per project, build after
            build: levels computed from automated runs and player reports, the frame rate of the
            nightly games, and the test suites&apos; pass rates.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/progress"
              className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              See the progress
            </Link>
            <Link href="/pc-listings" className="rounded-lg border px-4 py-2 font-medium">
              PC reports
            </Link>
            <Link href="/listings" className="rounded-lg border px-4 py-2 font-medium">
              Phone reports
            </Link>
            <Link href="/about" className="rounded-lg border px-4 py-2 font-medium">
              About
            </Link>
          </div>
        </header>
        <section className="grid gap-4 sm:grid-cols-2">
          {RECOMP_TYPE_ORDER.map((t) => (
            <div key={t} className="rounded-xl border p-4">
              <h2 className="font-semibold">{RECOMP_TYPES[t].label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{RECOMP_TYPES[t].definition}</p>
            </div>
          ))}
        </section>
      </div>
    </PageWithMetadata>
  )
}
