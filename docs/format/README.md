# The open run format: recomp-run/1

## Index

* [A run](#a-run)
  * [What was built](#what-was-built)
  * [The machine](#the-machine)
  * [A suite or a game](#a-suite-or-a-game)
  * [Series over the run](#series-over-the-run)
* [A project's runs, and how RecompReady takes them](#a-projects-runs-and-how-recompready-takes-them)
* [Checking a file](#checking-a-file)
* [How RecompReady compares two builds](#how-recompready-compares-two-builds)
* [Versions](#versions)
* [What a file never holds](#what-a-file-never-holds)

Any recompilation project (a static recompiler, a per-game port, a translation layer) can send RecompReady its test
runs in this format, so that its main, its nightlies, its releases and each pull request can be compared run by run,
on the same machines. A file is one run: one build of the project, on one machine, of one test suite or one game, once.
A run done three times is three files, each its round.

The format is JSON, one object per file (`.json`, or `.json.gz`). Its schemas, made from RecompReady's own
(`src/features/recomp-format/shared/run.schemas.ts`), are [recomp-run-1.schema.json](./recomp-run-1.schema.json) and
[recomp-runs-index-1.schema.json](./recomp-runs-index-1.schema.json) (JSON Schema 2020-12); the examples are in
[examples/](./examples/).

## A run

| Key | What it holds |
|---|---|
| `format` | `"recomp-run/1"` |
| `id` | the run's id, unique in its project: lower-case letters, digits, `.`, `-`, `_`, 1 to 128 |
| `project` | the project's slug on RecompReady: `scarletnx`, `n64recomp` |
| `kind` | `"suite"` (a test suite's run, with `suite`) or `"game"` (a game's run, with `game`) |
| `build` | what was built ([below](#what-was-built)) |
| `machine` | where it ran ([below](#the-machine)) |
| `ran_at` | when it started, UTC: `2026-12-03T22:07:16Z` |
| `seconds` | optional: how long it ran, when its log says |
| `round` | optional: the round, for a run done more than once |
| `outcome` | `finished`, `crashed`, `timeout` or `stopped` |
| `failure` | optional: how it failed, 300 characters at most |
| `cpu`, `memory` | optional: series over the run ([below](#series-over-the-run)) |
| `source` | optional: `url`, a page of the run, and `log`, its log, both `http://` or `https://` |

A key the format does not have is refused, so a misspelt one is never a value quietly not taken.

### What was built

`build.kind` says which build it is, and `build.commit` the commit that was built (7 to 64 lower-case hex digits):

| `kind` | Also | What it is |
|---|---|---|
| `main` | | the default branch at that commit |
| `pr` | `pr`, the pull request's number; optional `base`, the main commit its head was merged onto, when the build merged it | a pull request's head |
| `nightly` | `tag`, the nightly's tag | a nightly |
| `release` | `tag`, the release's tag or version | a release (a project whose releases are its nightlies says `nightly`) |

Each kind may say `committed` (the commit's day, `YYYY-MM-DD`), `branch` (the branch the build reports) and `repo`
(the repository's address, which RecompReady links commits and pull requests in).

### The machine

| Key | What it holds |
|---|---|
| `key` | optional: a name the project gives the machine, the same in each of its runs: runs are compared machine by machine |
| `kind` | `pc`, `handheld` or `console` |
| `os` | `linux`, `windows`, `macos`, `freebsd`, `android`, `ios` or `other`; `os_version` optional |
| `cpu` | the processor's name; `threads` and `ram_gb` optional |
| `gpu`, `driver`, `driver_version` | optional: the GPU, its driver (`radv`, `nvidia`, `turnip`) and the driver's version |

A machine with no `key` is told from others by all of its fields.

### A suite or a game

A suite's run (`kind: "suite"`) has `suite`: its `name` (a slug, `amberlith`), its `version`, the `mode` it ran with
(optional), and `cases`, 1 to 20000 of them, each its `suite`, its `name`, its `result` (`pass`, `fail`, `skip` or
`crash`) and, for a timed case, `ms`.

A game's run (`kind: "game"`) has `game`: its `key`, an opaque name such as `game-0123abcd` (never a title ID: one of
16 hex digits is refused), and optionally its `title`, `version`, `platform`, and `frames`: `window_s`, the seconds each
value covers, `fps`, a value a window, and `frame_ms_p50` and `frame_ms_p99` when the run measured frames.

### Series over the run

`cpu` is the processor over the run: `interval_s` between samples, `process_pct` (100 for one core busy) and, where the
run sampled them, `threads`, each thread's series by its name, as long as `process_pct`. `memory` is `interval_s` and
`rss_mib`. A series has 100000 values at most.

## A project's runs, and how RecompReady takes them

A project lists its runs in an index, `recomp-runs-index/1`, at an address anyone can read (a GitHub Pages site, a
release's asset, its own site), each run's file beside it:

```json
{
  "format": "recomp-runs-index/1",
  "project": "scarletnx",
  "runs": [{ "id": "tracer-412", "url": "https://example.org/runs/tracer-412.json", "sha256": "...", "sent": "2026-12-03T22:20:41Z" }]
}
```

`sha256` is the file's, as it is served (gzipped or not); `sent`, when it was listed. An index lists each id once.

RecompReady's administrators add a project's index once. RecompReady then reads it every 10 minutes and takes each run
it has not taken, or whose `sha256` changed: it downloads the file, checks its `sha256` and the whole of it against
the format, and keeps it as that project's run of that id. A file that does not hold is left out, with every problem
said in RecompReady's log, and taken at a later round once it holds. A run gone from the index stays.

ScarletNX's runs come so: Tracer, the bot its agents send their logs to, writes each as a recomp-run/1 file and lists
it in its index.

Here, the host that can reach the indexes downloads each project's into a folder of its own,
`sh scripts/recomp-format/fetch.sh INDEX_URL DIR/<project>` (only the runs whose SHA-256 changed), and the app takes
them from `DIR` every 10 minutes when `RECOMP_RUNS_DIR` names it (`pnpm recomp:collect DIR` does one round by hand). A
project is added once, `pnpm recomp:source --add PROJECT EMULATOR INDEX_URL`; `pnpm recomp:source --list` says when
each was read and why its last round failed. A pull request's runs are at `/pr/<project>/<number>`, beside main's, and
`/pr` lists them; `/api/runs/pr?project=<project>&pr=<number>` gives the same as JSON.

## Checking a file

    pnpm recomp:validate FILE...

checks each file as RecompReady does: a line saying what it is (`recomp-run/1 tracer-412 of scarletnx, PR #3197 at
8c258f6..., amberlith 1.2.0-7cde2e6, 6 case(s)`), or each problem with the value the file holds (`suite.cases.0.result:
Invalid option: expected one of "pass"|"fail"|"skip"|"crash" (it holds "passed")`). Exit 0 when every file holds, 1
when one does not. Any JSON Schema 2020-12 validator checks the same with the schemas, but for what JSON Schema does
not say: each `cpu.threads` series as long as `process_pct`, and each id once in an index.

## How RecompReady compares two builds

A pull request's page sets its runs beside main's, machine by machine (`machine.key`, else all of its fields) and
subject by subject (a suite's `name`, `version` and `mode`; a game's `key`). Main's side is every run, on that machine
and subject, of the newest main commit that ran there at or before the pull request's last run, so that an A/B's main
rounds between the pull request's are its base; the page names the runs taken. Each side is all of its rounds, shown
in the order they ran.

- A case changed when its result in every run of one side differs from its result in every run of the other; a case
  whose runs disagree within a side is unstable, shown apart.
- A timed case, or a game's frames, is faster or slower only when each side has 2 runs or more and the two sides' runs
  do not overlap: every run of one below every run of the other. Else it is the same within the noise. A side of one
  run has no noise band: such a case is not judged ("1 round: no noise band"), never faster or slower.
- Each run's numbers are shown, with when it ran, so a reader sees what the verdict rests on.

Beside its tables, each machine's subject is drawn: each run's cases by result; every timed case as its pull request
median against main's, a share of main's (below 0 is faster), with main's own runs shaded as the noise band and a tick
for each pull request run, the cases inside the noise left out past 40 rows until asked for; the picked case's runs on
one ms axis; and a game's frames a second, CPU and memory (`frames`, `cpu`, `memory`) over each run, a line a run.

## Versions

`format` names the version. A key added as optional keeps `recomp-run/1`: a reader of `/1` ignores none of the keys it
knows and refuses one it does not, so a file using an added key needs a RecompReady that has it. A key whose meaning
changes, a key that becomes required or a value that goes away makes `recomp-run/2`; RecompReady keeps reading `/1`
files, mapped to `/2`, and its tests read a `/1` file.

## What a file never holds

No user's name, no host name, no home folder or path, no address, no title ID, no game file. Free text is in
`failure` and a game's `title` alone, each short.
