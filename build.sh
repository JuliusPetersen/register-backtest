#!/bin/sh
# Recompute everything from the cached downloads. Steps 01 to 03 read the web and are run by hand.
set -e
cd "$(dirname "$0")"
for s in 04_analyse 05_order 06_rivals 07_strata 08_page; do python3 -I scripts/$s.py > .cache/$s.log; done
python3 -I scripts/09_text.py
