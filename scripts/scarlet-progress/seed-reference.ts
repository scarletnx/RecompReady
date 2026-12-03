/*
 * The reference rows our instance needs before scarlet-progress/import.ts: EmuReady's own systems (on a database
 * that has none yet), performance scale and permissions, from its seeders; then the systems our records use renamed
 * to the names we show (SYSTEM_RENAMES). No sample users, games or listings.
 *
 *   pnpm exec tsx scripts/scarlet-progress/seed-reference.ts
 */
import { createPrismaClient } from '@/server/prisma-client'
import performanceScalesSeeder from '../../prisma/seeders/performanceScalesSeeder'
import permissionsSeeder from '../../prisma/seeders/permissionsSeeder'
import systemsSeeder from '../../prisma/seeders/systemsSeeder'

// EmuReady's system name -> the name our instance shows: the platform as we write it, never with the console
// maker's name. The records name the platform this way too.
export const SYSTEM_RENAMES: Record<string, string> = {
  'Nintendo Switch': 'Switch',
  'Nintendo 3DS': '3DS',
  'Nintendo Game Boy Advance': 'GBA',
  'Sony PlayStation': 'PS1',
  'Sony PlayStation 2': 'PS2',
  'Sony PlayStation 3': 'PS3',
  'Sony PlayStation Vita': 'PS Vita',
}

const prisma = createPrismaClient()

async function renameSystems() {
  for (const [from, to] of Object.entries(SYSTEM_RENAMES)) {
    const old = await prisma.system.findUnique({ where: { name: from } })
    if (!old) continue
    const taken = await prisma.system.findUnique({ where: { name: to } })
    if (taken) {
      throw new Error(
        `system "${from}" cannot become "${to}": a system "${to}" exists (${taken.id}); merge them by hand`,
      )
    }
    await prisma.system.update({ where: { id: old.id }, data: { name: to } })
    console.info(`system "${from}" is now "${to}"`)
  }
}

async function main() {
  // EmuReady's seeder upserts by name: on a database whose systems we renamed it would add the old names back.
  if ((await prisma.system.count()) === 0) await systemsSeeder(prisma)
  else console.info("systems: the database has them already, EmuReady's seeder not run")
  await renameSystems()
  await performanceScalesSeeder(prisma)
  await permissionsSeeder(prisma)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
