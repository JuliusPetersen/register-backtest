# Plan for a second test on financial companies, written on 31 December 2026 before any incident of these companies was read

**Why.** The first test has two weak points. The companies are software companies, and the final order was chosen after the first results. This test uses other companies, all of them licensed in finance, and an order that no longer changes.

**Companies.** Banks, payment, e-money, investment and crypto-asset companies in the EU, EEA, the United Kingdom and Switzerland that run a public status page in the Statuspage format.
- Web addresses come from two registers of ESMA (crypto-asset service providers and e-money token issuers, both include banks) and from Open Banking Tracker.
- `scripts/10_finance_frame.py` looks for a status page at each address. It reads the name and the creation date of the page and no incident.
- A company stays only if a public register or its own legal notice shows a licence for the company that runs the page. Pages of software suppliers are dropped, and so are companies from the first test. One page counts once.

**Order.** The same as in the first test, without any change. First the number of earlier outages in `data/outages.json` that the company blamed on this provider, then the number of unplanned notices published before the outage, then the name.

**List.** The registers are not public, and most of these companies do not publish their providers. So every company is on the list in every outage. That is close to what the first test showed for the big providers, where the list named most companies.

**Outages, windows and hits.** The same as in the first test. The first outage of each provider only counts as past. The notice behind every match is read and corrected with the same rules. A silent page still proves nothing.

**Main measure.** The share of all hits that sit in the first quarter of the order, over all outages together. Without an order the expected share is 25%.

**When the order counts as confirmed.** The share is at least 37.5%, which is one and a half times the expected share, and the lower end of the 95% interval is above 25%. The interval comes from drawing companies at random. If one of the two fails, the page says that the order did not hold for financial companies.

**Also reported.** The same share when sorted only by the number of notices, and only by past incidents. The number of hits and companies. Results per outage are too small to say anything on their own.

**Known limits, stated in advance.** Large banks rarely run a status page like this, so the sample leans to young digital companies. I knew from the news that Revolut and some British banks had trouble on 20 October 2026.
