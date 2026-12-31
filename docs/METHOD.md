# Method, written before any result was computed (30 December 2026)

**Question.** A register of suppliers says who depends on which cloud. When that cloud fails, does the register tell you who goes down?

**Why it can be tested.** Software companies publish the subcontractors they use (GDPR Article 28 lists). They also publish their own incidents on status pages. Large cloud outages are dated by the cloud providers themselves. The three together allow a back-test.

## Sample
- Suppliers: every company in Third Party Index (CC BY 4.0) with at least three listed subcontractors and a status page on the Statuspage platform whose history is public back to June 2025. No supplier is added or removed by hand after results are seen, except for documented reading errors.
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
- The suppliers are companies with public pages, almost all software firms, not the suppliers of any bank. No bank is examined in the first test. The second test, added on 31 December, has at least eleven.
- Subcontractor lists cover personal data. A cloud that never touches personal data may be missing.

## Change made on 30 December 2026 after a first look at 127 suppliers

The first sample came from a smaller vendor map. 119 of its 127 suppliers named AWS, so there was almost nobody left to compare with. I widened the sample to the whole index and added the warning rules below. Both changes were committed before the match was run on the wide sample.

**Warning rules.** Each rule turns the register into a list of suppliers to worry about on the day of the outage.
1. *Provider*: the supplier's list names the provider.
2. *Provider and country*: it names the provider and gives a location that includes the country of the failed region, or gives no location. For a global outage this equals rule 1.
3. *Provider and role*: it names the provider for hosting or infrastructure, or gives no purpose.
4. *Chain*: it names the provider, or it names a company whose own list names the provider.

A rule is good when many of the suppliers it warns about are hit, and few suppliers it stays silent about are hit.

## Second change on 30 December 2026, after the first match and before rule 5 was computed

**Reading errors.** Claude Code read the notices behind all matches that did not name the provider, and all matches of the 18 smaller outages. Those that blame something else, such as an SMS provider or a bank, no longer count as hits. Each one is listed with its reason in `data/corrections.json`. Matches that name the provider in the four largest outages were only sampled.

**Rule 5, Provider and past incident.** The first match showed that rules 1 to 4 warn hundreds of suppliers for outages that hit a handful. Supervisors plan to link the register with incident reports, so I test that idea as well.
- *Provider and past incident*: the supplier names the provider, and an earlier incident of its own, in an earlier outage from the list, was blamed on the same provider. It uses only what was known on the day. It cannot be tested for the first outage of a provider.

**A trap, and the control for it.** Some companies write more on their status page than others. Rule 5 could simply find the talkative ones. The control group therefore holds suppliers that name the provider and blamed a *different* provider in an earlier outage. They are just as talkative. Rule 5 only means something if it beats this control group.

## Third step on 30 December 2026, defined before the call order was computed

Rule 5 passed its control in the first table. A yes or no list is still of little use on the day, because nobody can call hundreds of companies at once. So I turn it into an order.

**Call order.** Only suppliers whose list names the failed provider are called. They are sorted by the number of earlier outages in the list for which they blamed this provider by name, most first. Suppliers with the same number have no order among themselves, so I use the average over all orders of that group.

**Measure.** After a given number of calls, how many of the suppliers that were hit have been reached. The comparison is the register alone, where every supplier that names the provider is equally likely to be next. The first outage of each provider is left out, because there is no past yet.

**Forward test.** The index has kept its lists since September 2026. For the outages after 21 September 2026 both the list and the past incidents existed before the outage. They are reported separately.

## Fourth step on 30 December 2026, after a rival order did as well

I compared the call order with two rivals (`scripts/06_rivals.py`). Sorting by the plain number of incidents a supplier has ever published reaches about as many hit suppliers from 50 calls on. Sorting by incidents blamed on other providers does well for the first 25 calls. So the call order alone does not prove that the past incident is what counts. The next check was therefore defined after seeing this result.

**Same talkativeness.** For each outage, the suppliers that name the provider are cut into four equal groups by the number of incidents they had published before that day. Inside each group I compare those with a past incident on this provider and those without. The groups are pooled with the Mantel-Haenszel odds ratio. A value near 1 means that the past incident adds nothing.

## Third set of reading errors, 30 December 2026, found while building the page

Some notices name the provider only to say that the company is not affected, or that it is watching. All matches were searched for such wording and the results were read. Notices that report no problem of their own no longer count as hits. Partial problems still count. All results were computed again afterwards.

## Fix of the country rule, 30 December 2026

Reading the lists of the companies hit in London showed that rule 2 missed city names ("Europe West2 (London)") and wording such as "selected by customer". Both now count as a match. This makes rule 2 look better than before.

## Corrections after an independent review, 30 December 2026

A reviewer who had not built this recomputed the numbers and read the rules. These points changed.

- **A bank in the sample.** One company in the index, Banking Circle, has a bank licence. No bank should be part of the first test, so it is left out.
- **Forward test.** The text above says that the lists existed before the last six outages. That was wrong for some entries. The index notes when it first saw an entry, and up to 182 entries per outage were added later. The forward test now counts only entries that were on file on the day of the outage. The final order was chosen after these outages had been seen, so this is not an independent test.
- **What silence means.** About 7% of the entries did open an incident during an outage but did not blame the provider. The text no longer says that they reported nothing.
- **Hits, not companies.** A hit is one company in one outage. One company can be hit several times.
- **Interval.** The odds ratio is now also checked by drawing whole outages. The page shows the wider range.
- **AWS sources.** Each AWS outage now links to its own event.
- **December outage.** The entry for 13 December 2026 joined two outages of Microsoft, storage in many regions and DNS in West Europe, which overlapped by an hour. It stays one entry, because notices in the overlap cannot be told apart, but it now says so and links to both reports.

## Second check of the data, 30 December 2026

A second reviewer read 60 of the 228 hits and found five wrong ones. After that, Claude Code read the notice behind every hit in the 18 outages. These points changed.

- **Wrong page.** The status address of Chronosphere leads to the page of its new owner, Palo Alto Networks. The company is left out. The sample has 763 companies now.
- **Time zones.** The script did not know seven zone names and dropped 288 notices. It also used the zone of the closing time for the start, and gave notices that ran past New Year the wrong year. It now uses the zone that is set for each page.
- **Wrong hits.** Fourteen notices were taken out. Some only named the cloud as the place where a product runs, some passed on the news without a problem of their own, and four were about another Microsoft problem with language models on the same day.
- **Missed hits.** Nine notices were added. Eight blamed a supplier in words the search did not know, such as "vendor outage". One had been taken out earlier for a reason that is not in its text. To find them, all 385 notices that opened during an outage without being counted were searched for words about suppliers. The matches were read, and so was a sample of 40. The other notices were not read one by one, so a few hits may still be missing.
- **AWS on 1 March 2026.** The outage covered the Emirates and Bahrain. The label now says so.
- **Not covered.** In the first outage of each provider, notices that name the provider were only sampled. They only count as past incidents.

| | Before | After |
|---|---|---|
| Hits | 228 | 222 |
| Found in 50 calls, past incidents first | 88 | 82 |
| Found in 50 calls, A to Z | 26 | 27 |
| Odds ratio at equal activity | 4.8 (3.1 to 9.4) | 4.4 (2.7 to 9.4) |
| Last six outages, entries on file on the day | 16 of 27 | 14 of 23 |

## Second test, on licensed financial companies, 31 December 2026

The plan is in [PLAN_FINANCE.md](PLAN_FINANCE.md). It was committed before any incident of these companies was read, and so was the list of companies.

**Result.** 61 companies, 18 outages, 9 hits from 7 companies in 5 outages. 6 of the 9 hits sit in the first quarter of the order, against 2.25 expected by chance. The 95% interval of the share is 33% to 100%. Both conditions of the plan are met.

**How to read it.** Nine hits are few. Sorted only by the number of notices, 5 of the 9 are in the first quarter. Sorted only by past incidents, 2 are. So the order cannot be told apart from sorting by notices, and the test does not show that past incidents add anything for financial companies. In 13 outages none of the 61 blamed the provider.

**Reading decisions.** All 138 notices that opened during an outage were listed and the unclear ones read in full. Ten decisions are in `data/finance_corrections.json`, each with its reason. They were committed before the count.

**Weak hits, checked after the count.** Two of the six hits in the first quarter, MoonPay and Solidgate on 20 October 2026, say that Revolut was down because of Google Cloud. They pass on the trouble of another company. A third, MoonPay on 8 May 2026, blames an upstream service provider without a name for late deliveries of some crypto-assets. The rule in the plan counts all three, so the result stays. The same bootstrap without them gives this.

| Hits counted | In the first quarter | 95% interval | Mark of 25% |
|---|---|---|---|
| All nine | 6 of 9 | 33% to 100% | met |
| Without the two about Revolut | 4 of 7 | 20% to 100% | missed |
| Without the one that names nobody | 5 of 8 | 29% to 100% | met |
| Without all three | 3 of 6 | 0% to 100% | missed |

**When it was done.** Plan, list of companies, corrections and count were all committed on 31 December 2026, within a short time and in this order. Claude Code read the notices.

**One gap.** The payment register of the EBA was closed for maintenance over the turn of the year, so the companies come from the two ESMA registers and Open Banking Tracker only.

## Third test, public status pages as an early alarm, 31 December 2026

The plan is in [PLAN_ALARM.md](PLAN_ALARM.md). It was committed before the count. The London case was known before, as the plan says.

**Result.** 1,902 notices from 476 of the 763 companies name one of the four providers. With three companies within 60 minutes the alarm rang in 12 of the 22 outages, 2 to 143 minutes after the start. It rang 15 more times. 14 of these were real trouble at the provider and one is unclear. How each was judged is in `data/alarms_read.json`.

| Companies needed | Rang in | Other alarms |
|---|---|---|
| 2 | 16 of 22 | 66, not read |
| 3 | 12 of 22 | 15, all read |
| 5 | 6 of 22 | 10, not read separately |

**Against the provider.** In three Google outages the alarm came 29, 31 and 67 minutes before Google's first public notice, and on 29 October 2025 10 minutes before the first notice of Microsoft. For Cloudflare on 18 November 2025 it came 3 minutes after, for AWS on 1 March and 8 May 2026 57 and 2 minutes after. AWS outages are dated by the first notice of AWS, so an alarm before that notice counts as one of the 15 others. This happened once, on 28 January 2026, by two minutes.

**Added after the plan.** The search for a provider's name also finds other products of the same company, such as Microsoft 365, Google Play and Google Pay. These alarms are real, but they are not cloud outages. Pages that belong to a provider's own products were not removed. Reading "24 quiet hours" as 24 hours after the alarm gives the same 27 alarms.

**Edited texts, checked after the count.** 246 of the 1,902 texts were edited more than five minutes after they were posted, and the first wording is not kept. Dated at the last edit instead, the alarm rings in 11 of the 22 outages. It still comes 67 minutes before Google in London, 31 minutes before Google in June 2025 and 10 minutes before Microsoft. In the Google outage of 1 September 2026 it then comes 4 minutes after Google.

**What the count misses.** `scripts/02_status.py` keeps the first 400 characters of each message. A notice that names the provider only after that is not counted.

**London.** `scripts/14_london.py` reads when each notice was stored. At least five companies had named Google before 09:09 British time, the time the authorities give. A sixth, StatusCake, posted at 09:08 but edited its text at 09:52, so the first wording is unknown. Google's own first notice was stored at 09:35.
