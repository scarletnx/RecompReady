import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PrRuns } from '@/features/recomp-format/client/PrRuns'

interface Props {
  params: Promise<{ project: string; number: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { project, number } = await params
  return { title: `${project} #${number}: its runs beside main's` }
}

// A pull request's runs beside main's: the page is a shell, the runs come from /api/runs/pr and are drawn in
// the browser
export default async function PrPage({ params }: Props) {
  const { project, number } = await params
  const pr = Number(number)
  if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(project) || !Number.isInteger(pr) || pr < 1) notFound()
  // min-w-0: a flex item of the layout, it would grow to its widest table; the tables scroll instead
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 px-4 py-8">
      <p className="text-sm">
        <Link className="underline" href="/pr">
          Pull requests
        </Link>
      </p>
      <h1 className="text-3xl font-bold">
        {project}: pull request #{pr}
      </h1>
      <PrRuns project={project} pr={pr} />
    </div>
  )
}
