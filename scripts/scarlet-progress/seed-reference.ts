/*
 * The reference rows our instance needs before scarlet-progress/import.ts: EmuReady's own systems (on a database
 * that has none yet), performance scale and permissions, from its seeders; then the systems our records use renamed
 * to the names we show (SYSTEM_RENAMES). No sample users, games or listings.
 *
 *   pnpm exec tsx scripts/scarlet-progress/seed-reference.ts
 */
import { createPrismaClient } from '@/server/prisma-client'
import { PROJECTS } from './projects'
import performanceScalesSeeder from '../../prisma/seeders/performanceScalesSeeder'
import permissionsSeeder from '../../prisma/seeders/permissionsSeeder'
import systemsSeeder from '../../prisma/seeders/systemsSeeder'

// EmuReady's system name -> the name our instance shows: the platform as we write it, never with the console
// maker's name. The records name the platform this way too.
export const SYSTEM_RENAMES: Record<string, string> = {
  'Nintendo Switch': 'Switch',
  'Nintendo Switch 2': 'Switch 2',
  'Nintendo 64': 'N64',
  'Microsoft Xbox 360': 'Xbox 360',
  'Sony PlayStation 4': 'PS4',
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

// RecompReady's level below Loadable: the program recompiled but drew nothing. EmuReady's seeder ranks Nothing 8;
// this puts Recompiles at 8 and Nothing at 9 after it, every run.
async function recompilesLevel() {
  await prisma.performanceScale.upsert({
    where: { label: 'Recompiles' },
    update: { rank: 8, description: 'Recompiles, but draws nothing.' },
    create: { label: 'Recompiles', rank: 8, description: 'Recompiles, but draws nothing.' },
  })
  await prisma.performanceScale.update({ where: { label: 'Nothing' }, data: { rank: 9 } })
}

// The other projects, public facts only; a platform EmuReady does not have is made (Game Boy).
async function seedProjects() {
  for (const p of PROJECTS) {
    const systems = []
    for (const name of p.platforms) {
      systems.push(await prisma.system.upsert({ where: { name }, update: {}, create: { name } }))
    }
    const data = {
      recompType: p.recompType,
      targets: p.targets,
      repositoryUrl: p.repositoryUrl,
      description: p.description,
      builtWith: p.builtWith ?? null,
    }
    await prisma.emulator.upsert({
      where: { name: p.name },
      update: { ...data, systems: { set: systems.map((x) => ({ id: x.id })) } },
      create: { name: p.name, ...data, systems: { connect: systems.map((x) => ({ id: x.id })) } },
    })
  }
  console.info(`projects: ${PROJECTS.length} listed with their public facts`)
}

async function main() {
  // EmuReady's seeder upserts by name: on a database whose systems we renamed it would add the old names back.
  if ((await prisma.system.count()) === 0) await systemsSeeder(prisma)
  else console.info("systems: the database has them already, EmuReady's seeder not run")
  await renameSystems()
  await performanceScalesSeeder(prisma)
  await recompilesLevel()
  await seedProjects()
  await permissionsSeeder(prisma)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
