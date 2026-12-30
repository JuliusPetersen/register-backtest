# Method, written before any result was computed (30 December 2026)

**Question.** A register of suppliers says who depends on which cloud. When that cloud fails, does the register tell you who goes down?

**Why it can be tested.** Software companies publish the subcontractors they use (GDPR Article 28 lists). They also publish their own incidents on status pages. Large cloud outages are dated by the cloud providers themselves. The three together allow a back-test.

## Sample
- Suppliers: all companies that (1) run a status page on the Statuspage platform with a public history, and (2) have a public subcontractor list that can be read. Frame: the vendor map of APProjects (CC BY 4.0) joined with list addresses from SpecStream (CC BY 4.0). No supplier is added or removed by hand after results are seen, except for documented reading errors.
- Outages: outages of AWS, Microsoft, Google Cloud and Cloudflare from June 2025 to December 2026 with a dated statement of the provider, at least two hours long, and touching general services (not one product for a small group). The list is fixed in `data/outages.json` before the match.

## Measures
- **Named:** the supplier's own list names the provider.
- **Hit:** the supplier opened an unplanned incident between one hour before the start and two hours after the end of the outage, and the text of that incident names the provider or calls it a cloud or upstream provider problem.
- **Any incident:** the same window, any unplanned incident, whatever the text says.
- **Normal level:** the share of the same suppliers with any incident in the same window one and two weeks earlier and later. Windows that overlap another outage in the list are dropped.

## What is reported
1. Of the suppliers that name the provider, how many were hit.
2. Of the suppliers that were hit, how many had named the provider.
3. The same against the normal level.
4. What the suppliers' own texts say about the reason and the region.

## Known limits, stated in advance
- A silent status page does not mean nothing happened. Hit rates are a lower bound.
- The lists were read in December 2026, most outages are older. A check with archived lists follows where copies exist.
- The suppliers are software companies with public pages, not the suppliers of any bank. No bank is named or examined.
- Subcontractor lists cover personal data. A cloud that never touches personal data may be missing.
