/*
 * The other recompilation projects RecompReady lists, with their public facts only (each repository's own name,
 * description and licence on GitHub, 03/12) and no reports, until their people report. A port is linked to the
 * tool it was built with. Approved by DraVee (T747). Not yet checked: that no repository ships game files
 * (PROGRESSO, open).
 */
import type { RecompType } from '@orm'

export interface ProjectSeed {
  name: string
  recompType: RecompType
  platforms: string[] // our system names (seed-reference.ts renames or creates them)
  targets: string
  repositoryUrl: string
  description: string
  builtWith?: string
}

export const PROJECTS: ProjectSeed[] = [
  {
    name: 'N64Recomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['N64'],
    targets: 'native executables',
    repositoryUrl: 'https://github.com/N64Recomp/N64Recomp',
    description: 'Tool to statically recompile N64 games into native executables. MIT.',
  },
  {
    name: 'XenonRecomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'native executables',
    repositoryUrl: 'https://github.com/hedge-dev/XenonRecomp',
    description: 'A tool for recompiling Xbox 360 games to native executables. MIT.',
  },
  {
    name: 'ReXGlue SDK',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'native programs',
    repositoryUrl: 'https://github.com/rexglue/rexglue-sdk',
    description: 'Xbox 360 recompilation runtime and toolkit. No licence stated.',
  },
  {
    name: 'PS2Recomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['PS2'],
    targets: 'native PC ports',
    repositoryUrl: 'https://github.com/ran-j/PS2Recomp',
    description:
      'PlayStation 2 static recompiler and runtime tool to make native PC ports. GPL-3.0.',
  },
  {
    name: 'RecompOne',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['PS1'],
    targets: 'native programs',
    repositoryUrl: 'https://github.com/BlackLabelHQ/RecompOne',
    description: 'PSX static recompiler and runtime. MIT.',
  },
  {
    name: 'psxrecomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['PS1'],
    targets: 'native programs',
    repositoryUrl: 'https://github.com/RetroPortingToolKit/psxrecomp',
    description: 'PlayStation game static recompiler ecosystem. No licence stated.',
  },
  {
    name: 'gb-recompiled',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Game Boy', 'Game Boy Color'],
    targets: 'portable C with an SDL2 runtime',
    repositoryUrl: 'https://github.com/arcanite24/gb-recompiled',
    description:
      'Static recompiler for Game Boy and Game Boy Color ROMs that emits portable C projects with an SDL2 runtime. MIT.',
  },
  {
    name: 'shadPS4',
    recompType: 'TRANSLATION_LAYER',
    platforms: ['PS4'],
    targets: 'Windows, Linux, macOS, FreeBSD',
    repositoryUrl: 'https://github.com/shadps4-emu/shadPS4',
    description: 'PlayStation 4 emulator for Windows, Linux, macOS and FreeBSD. GPL-2.0.',
  },
  // Ports, each built with one of the tools above, as their repositories say.
  {
    name: 'Zelda64Recomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['N64'],
    targets: 'Windows, Linux, macOS',
    repositoryUrl: 'https://github.com/Zelda64Recomp/Zelda64Recomp',
    description: 'Static recompilation of an N64 game for PC. GPL-3.0.',
    builtWith: 'N64Recomp',
  },
  {
    name: 'BanjoRecomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['N64'],
    targets: 'Windows, Linux, macOS',
    repositoryUrl: 'https://github.com/BanjoRecomp/BanjoRecomp',
    description: 'PC port of an N64 game made using N64: Recompiled. GPL-3.0.',
    builtWith: 'N64Recomp',
  },
  {
    name: 'UnleashedRecomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'PC',
    repositoryUrl: 'https://github.com/hedge-dev/UnleashedRecomp',
    description:
      'An unofficial PC port of an Xbox 360 game created through static recompilation. GPL-3.0.',
    builtWith: 'XenonRecomp',
  },
  {
    name: 'MarathonRecomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'PC',
    repositoryUrl: 'https://github.com/sonicnext-dev/MarathonRecomp',
    description:
      'An unofficial PC port of an Xbox 360 game created through static recompilation. GPL-3.0.',
    builtWith: 'XenonRecomp',
  },
  {
    name: 'hells-gate-recomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'PC',
    repositoryUrl: 'https://github.com/florinp93/hells-gate-recomp',
    description:
      'Xbox 360 to PC port of a game using ReXGlue (static recompilation). No licence stated.',
    builtWith: 'ReXGlue SDK',
  },
  {
    name: 'AC6_recomp',
    recompType: 'PER_GAME_RECOMPILATION',
    platforms: ['Xbox 360'],
    targets: 'PC',
    repositoryUrl: 'https://github.com/sal063/AC6_recomp',
    description: 'Static recompilation of an Xbox 360 game with ReXGlue. BSD-3-Clause.',
    builtWith: 'ReXGlue SDK',
  },
]
