import type { RecompType } from '@orm'

// How a project gets a program onto the host, one line each, as the site shows it (T746; the words are the
// coordinator's to approve before they ship).
export const RECOMP_TYPES: Record<RecompType, { label: string; definition: string }> = {
  META_RECOMPILATION: {
    label: 'Meta-recompilation',
    definition:
      'The recompiler is generated, not hand-written: descriptions of the source machine (its instructions and what each one does) produce the translator, so one engine serves every platform it is given a description for.',
  },
  RECOMPILATION: {
    label: 'Recompilation',
    definition:
      "A platform's programs are translated ahead of time into the host's native code, any program of that platform with no per-game work; the project's own runtime answers what the program asks of the console.",
  },
  PER_GAME_RECOMPILATION: {
    label: 'Per-game recompilation',
    definition:
      'One game at a time: its code is translated ahead of time into a native program, usually through C or C++, with fixes or hooks written for that game or its platform, so each game becomes a port of its own.',
  },
  TRANSLATION_LAYER: {
    label: 'Translation layer',
    definition:
      "No processor translation: the program's own machine code runs as it is on a host with the same instruction set, and only its system and graphics calls are translated to the host's.",
  },
}

export const RECOMP_TYPE_ORDER: RecompType[] = [
  'META_RECOMPILATION',
  'RECOMPILATION',
  'PER_GAME_RECOMPILATION',
  'TRANSLATION_LAYER',
]
