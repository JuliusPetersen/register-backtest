# Whom to call first when a cloud provider fails

A supplier register shows who uses which cloud. When that cloud fails, does the register tell you who is hit? Registers of banks are not public. I tested the idea on 18 real outages of AWS, Microsoft and Google Cloud between October 2025 and December 2026, with the public subcontractor lists and status pages of 763 companies, almost all of them software companies.

**Result.** The list alone names 306 to 668 companies per outage, and 97% of these entries never blamed the provider for a problem. From A to Z, 50 calls per outage find 27 of 222 hits. A hit is one company in one outage. Sorted by past incidents on the same provider, then by the number of notices published, 50 calls find 82. Among companies that write equally much, those with a past incident have 4.4 times the odds of being hit again (95% interval 2.7 to 9.4).

**What it does not show.** The companies are not banks, and a public list of subcontractors is narrower than a bank's register. A silent status page proves nothing. The final order was chosen after the first results. For the last six outages, counting only entries that were on file on the day, 50 calls find 14 of 23 hits, against 3 without an order. Nobody who works in supervision has tried it yet.

## Look around
- `public/` is the page. Start it with `python3 -m http.server 8951 --directory public`.
- `docs/METHOD.md` was written before the first result. Every later change is dated there.
- `docs/PRODUCT.md` says who this is for, what is unproven and what exists already.
- `data/outages.json` holds the outages with the providers' own reports, and the ones I left out with the reason.
- `data/corrections.json` lists every notice whose count was changed after reading, each with the reason.
- `data/providers_on_lists.json` holds what each company's list says about the four providers.

## Run it again
Scripts 01 to 03 read the web and fill `.cache/`. `./build.sh` computes everything else in a few seconds and writes the numbers into the page. Tests: `python3 -I tests/run.py` and `node --test tests/*.mjs`. Only the Python standard library is used.

## Sources
Subcontractor lists from [Third Party Index](https://thirdpartyindex.com/), CC BY 4.0, selected and matched by me. Incidents from the public status page of each company. Outage times from the reports of the four providers. Fonts Sofia Sans and Sofia Sans Condensed, SIL Open Font License.

I built this with Claude Code, which wrote the code and read the status notices. The code is under the MIT License. This is an independent work sample. It is not connected to or endorsed by any authority or company named here.
