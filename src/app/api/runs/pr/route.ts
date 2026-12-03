import { connection, NextResponse } from 'next/server'
import { loadPrRuns } from '@/features/recomp-format/server/load'

// A pull request's runs beside main's, as the pull request's page draws them: GET ?project=SLUG&pr=N
export async function GET(request: Request) {
  await connection()
  const params = new URL(request.url).searchParams
  const project = params.get('project') ?? ''
  const pr = Number(params.get('pr'))
  if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(project) || !Number.isInteger(pr) || pr < 1)
    return NextResponse.json(
      {
        error: `project=${project} and pr=${params.get('pr')}: a project's slug and a pull request's number`,
      },
      { status: 400 },
    )
  const runs = await loadPrRuns(project, pr)
  if (!runs)
    return NextResponse.json(
      { error: `${project} has no runs of pull request #${pr}` },
      { status: 404 },
    )
  return NextResponse.json(runs)
}
