/*
 * One round of the runs the host left in DIR (DIR/<project>/index.json and its runs' files), as the app
 * takes them every 10 minutes with RECOMP_RUNS_DIR: each new or changed run kept, each that does not hold
 * left out with why.
 *
 *   pnpm recomp:collect DIR
 *
 * Exit 0 when every project's index was read, 1 when one was not, 2 usage.
 */
import { collectDir } from '@/features/recomp-format/server/collect'
import { prisma } from '@/server/db'

const dir = process.argv[2]
if (!dir || process.argv.length !== 3) {
  console.error('usage: pnpm recomp:collect DIR')
  process.exit(2)
}
collectDir(dir, (line) => console.log(line))
  .then(async (rounds) => {
    await prisma.$disconnect()
    process.exit(rounds.some((r) => r.error) ? 1 : 0)
  })
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
