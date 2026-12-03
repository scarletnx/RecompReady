/*
 * The reference rows an empty instance needs before scarlet-progress/import.ts: EmuReady's own systems,
 * performance scale and permissions, from its seeders. No sample users, games or listings.
 *
 *   pnpm exec tsx scripts/scarlet-progress/seed-reference.ts
 */
import { createPrismaClient } from '@/server/prisma-client'
import performanceScalesSeeder from '../../prisma/seeders/performanceScalesSeeder'
import permissionsSeeder from '../../prisma/seeders/permissionsSeeder'
import systemsSeeder from '../../prisma/seeders/systemsSeeder'

const prisma = createPrismaClient()

async function main() {
  await systemsSeeder(prisma)
  await performanceScalesSeeder(prisma)
  await permissionsSeeder(prisma)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
