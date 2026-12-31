#!/bin/sh
# Recompute everything from the cached downloads. Steps 01 to 03 read the web and are run by hand.
set -e
cd "$(dirname "$0")"
run() { python3 -I scripts/$1.py > .cache/$1.log; }
run 04_analyse; run 05_order
run 06_rivals & a=$!; run 07_strata & b=$!; wait $a; wait $b
run 08_page
python3 -I scripts/09_text.py
python3 -I scripts/13_offline.py
