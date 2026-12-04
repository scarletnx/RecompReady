#!/bin/sh
# SWS's themes (wimsy-core's docs/THEMES.md) into src/features/sws/shared/themes.ts: each theme and mode's roles as
# wimsy-dist's themes/theme.py made them for Tracer (wimsy-core's tracer/site/sws/<id>.css), each role --sws-<role>
# beside the app's own tokens, so that RecompReady wears the same themes as issues., git. and status.scarletnx.dev.
# The themes are Tracer's picker's: one that wimsy-core adds reaches this picker when this runs again.
#
#   sh scripts/sws/sync.sh WIMSY_CORE_CHECKOUT
#
# Run from the repository's root. Exit 0 written, 1 a theme of Tracer's picker without its three files, no
# default.css or no prettier (named), 2 usage.
set -eu
[ -x node_modules/.bin/prettier ] || { echo "sync: node_modules/.bin/prettier is not there: run pnpm install first" >&2; exit 1; }
[ $# -eq 1 ] || { echo "usage: sh scripts/sws/sync.sh WIMSY_CORE_CHECKOUT" >&2; exit 2; }
from=$1/tracer/site/sws
out=src/features/sws/shared/themes.ts
[ -f "$from/default.css" ] || { echo "sync: $from/default.css is not there" >&2; exit 1; }
# in the order of Tracer's own picker (tracer/src/site.h's SITE_THEMES), which wimsy-core's check-theme.sh holds to
# these files
themes=$(grep -o 'href=\\"/sws/[a-z]*\\"' "$1/tracer/src/site.h" | sed 's|.*/sws/\([a-z]*\).*|\1|' |
	grep -v -x -e auto -e light -e dark -e default)
[ -n "$themes" ] || { echo "sync: $1/tracer/src/site.h's SITE_THEMES names no theme" >&2; exit 1; }
for theme in $themes; do
	for mode in auto light dark; do
		[ -f "$from/$theme-$mode.css" ] || { echo "sync: $from/$theme-$mode.css is not there" >&2; exit 1; }
	done
done
rename='import json, re, sys
text = open(sys.argv[1]).read()
roles = "font|mono|bg|faint|ink|surface|raised|soft|accent|ok|warn|bad|rule|on-accent|on-ok|ok-fill|on-warn|warn-fill|on-bad|bad-fill"
print(json.dumps(re.sub(r"--(" + roles + r")(?![\w-])", r"--sws-\1", text)))'
commit=$(git -C "$1" log -1 --format=%h -- tracer/site/sws 2>/dev/null || echo unknown)
{
	echo "// Made by scripts/sws/sync.sh from wimsy-core $commit (tracer/site/sws): do not edit by hand"
	printf "export const SWS_THEME_NAMES = ["
	for theme in $themes; do printf "'%s', " "$theme"; done
	echo "'default'] as const"
	echo "export const SWS_THEMES: Record<string, string> = {"
	for theme in $themes; do
		for mode in auto light dark; do
			printf "  '%s': %s,\n" "$theme-$mode" "$(python3 -I -c "$rename" "$from/$theme-$mode.css")"
		done
	done
	printf "  default: %s,\n" "$(python3 -I -c "$rename" "$from/default.css")"
	echo "}"
} > "$out"
# in the repository's own format, so that a run on the same files changes nothing
node_modules/.bin/prettier --log-level warn --write "$out"
echo "sync: $out from wimsy-core $commit:" $themes default
