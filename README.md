# Whom to call first when a cloud provider fails

A supplier register shows who uses which cloud. When that cloud fails, does the register tell you who is hit? Registers of banks are not public. I tested the idea on 18 real outages of AWS, Microsoft and Google Cloud between October 2025 and December 2026, with the public subcontractor lists and status pages of 763 companies, almost all of them software companies.

**Result.** The list alone names 306 to 668 companies per outage, and 97% of these entries never blamed the provider for a problem. From A to Z, 50 calls per outage find 27 of 222 hits. A hit is one company in one outage. Sorted by past incidents on the same provider, then by the number of notices published, 50 calls find 82. Among companies that write equally much, those with a past incident have 4.4 times the odds of being hit again (95% interval 2.7 to 9.4).

**Second test.** I fixed the plan first, then sorted 61 licensed financial companies the same way. 6 of 9 hits sit in the first quarter of the order, where chance would put about two. It passed the mark only just. Two of the six only reported that Revolut was down, and without them the order misses the mark. It also cannot be told apart from sorting by the number of notices.

**London.** The Bank of England and the FCA learned of the Google outage on 20 October 2026 at 09:09. By then at least five software companies had named Google on public status pages, the first at 07:51. Many customers of Revolut could not pay for hours, also in Ireland, and the ECB supervises Revolut's European group directly. Only one data centre had lost power, and Revolut's backup did not take over. A register does not show whether a backup works. A simple alarm rule, fixed before it was applied to 19 months, rang in 12 of 22 outages and 15 more times, 14 of them for real trouble.

**For real registers.** `public/own.html` reads registers of information and major incident reports in the official DORA formats, builds the call list and tests the order on past outages. It also compares the recovery target that each bank wrote into its register with the downtime in its incident reports, company by company, and lists the banks that reported a longer downtime than their own target. That is a list of questions, not findings. It has only seen official samples and invented banks. Nothing leaves the computer.

**What it does not show.** The companies of the first test are not banks, and a public list of subcontractors is narrower than a bank's register. A silent status page proves nothing. The final order was chosen after the results of the first test. For the last six outages, counting only entries that were on file on the day, 50 calls find 14 of 23 hits, against 3 without an order. Nobody who works in supervision has tried it yet.

## Look around
- `public/` is the page. Start it with `python3 -m http.server 8951 --directory public`.
- `docs/METHOD.md` was written before the first result. Every later change is dated there.
- `docs/PLAN_FINANCE.md` and `docs/PLAN_ALARM.md` were written before the second and third test.
- `docs/PRODUCT.md` says who this is for, what is unproven and what exists already.
- `data/outages.json` holds the outages with the providers' own reports, and the ones I left out with the reason.
- `data/corrections.json` lists every notice whose count was changed after reading, each with the reason.
- `data/providers_on_lists.json` holds what each company's list says about the four providers.

## Run it again
Scripts 01 to 03 read the web and fill `.cache/`. `./build.sh` computes everything else in a few seconds and writes the numbers into the page. Tests: `python3 -I tests/run.py` and `node --test tests/*.mjs`. Only the Python standard library is used.

## Sources
Financial companies from the registers of [ESMA](https://www.esma.europa.eu/) and from [Open Banking Tracker](https://www.openbankingtracker.com/), CC BY-NC-SA 4.0, used only to find addresses. Subcontractor lists from [Third Party Index](https://thirdpartyindex.com/), CC BY 4.0, selected and matched by me. Incidents from the public status page of each company. Outage times from the reports of the four providers. Fonts Sofia Sans and Sofia Sans Condensed, SIL Open Font License.

I built this with Claude Code, which wrote the code and read the status notices. The code is under the MIT License. This is an independent work sample. It is not connected to or endorsed by any authority or company named here.
