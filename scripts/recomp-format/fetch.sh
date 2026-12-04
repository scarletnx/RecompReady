#!/bin/sh
# A project's runs downloaded for RecompReady (docs/format/README.md), on a host that can reach them: its index into
# DIR/index.json, and each run it lists that DIR does not hold with that SHA-256, as DIR/<the last part of its
# address>. The app takes them from there (RECOMP_RUNS_DIR=<DIR's parent>, a folder per project). A run's file is
# kept only once its SHA-256 is the index's. Needs curl, sha256sum and python3.
#
#   sh scripts/recomp-format/fetch.sh INDEX_URL DIR
#
# Exit 0 done, 1 when a download or a check failed (each said), 2 usage.
set -eu
[ $# -eq 2 ] || { echo "usage: sh fetch.sh INDEX_URL DIR" >&2; exit 2; }
url=$1 dir=$2
mkdir -p "$dir"
if ! curl -fsS -m 60 -o "$dir/index.json.new" "$url"; then
	echo "fetch: $url: the index was not downloaded" >&2
	exit 1
fi
mv "$dir/index.json.new" "$dir/index.json"
python3 -I -c 'import json, sys
for run in json.load(open(sys.argv[1]))["runs"]:
    print(run["sha256"], run["url"])' "$dir/index.json" > "$dir/.listed"
failed=0 got=0
while read -r sha run; do
	name=${run##*/}
	case "$name" in
	'' | .* | index.json)
		echo "fetch: $run: no file name to keep it under" >&2
		failed=1
		continue
		;;
	esac
	[ -f "$dir/$name" ] && [ "$(sha256sum < "$dir/$name" | cut -d' ' -f1)" = "$sha" ] && continue
	if curl -fsS -m 120 -o "$dir/$name.new" "$run" && [ "$(sha256sum < "$dir/$name.new" | cut -d' ' -f1)" = "$sha" ]; then
		mv "$dir/$name.new" "$dir/$name"
		got=$((got + 1))
	else
		echo "fetch: $run: not downloaded, or its SHA-256 is not the index's $sha" >&2
		rm -f "$dir/$name.new"
		failed=1
	fi
done < "$dir/.listed"
echo "fetch: $url: $(wc -l < "$dir/.listed") run(s) listed, $got downloaded"
exit $failed
