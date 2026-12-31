# Product notes

**Who it is for.** Someone who looks across many banks on the day a large cloud provider fails, such as a team for IT risk across the 112 banks that the ECB supervises directly, or a national authority with hundreds of small ones. A bank's own supervision team can call it without a list. The phone and the inbox allow a few dozen questions in the first hours. That is my assumption.

**The job.** Decide whom to ask first, with data that is already there. Banks must report within four hours of classifying an incident as major, and at the latest 24 hours after noticing it, or later if they classify it later (Regulation (EU) 2025/301, Article 5). The list is for the time before that.

**Why now.** ECB Banking Supervision plans a targeted review of banks' dependence on cloud providers in its priorities for 2027 to 2029. On 20 October 2026 a power failure in one Google data centre in London kept many customers of Revolut from paying for hours, also in Ireland. Revolut's European group is supervised directly by the ECB. Its backup systems did not take over as expected. A register says who uses Google and how fast a bank wants its critical functions back, not whether the backup works. BaFin wrote in January 2025 that register data can help to identify potentially affected companies and warn them early. The European supervisory authorities wrote in June 2026 that they want to analyse the register together with major incident reports. I found no published test of whether that works.

**What I tried and dropped.** The country field helps in some outages and misleads in others. The purpose field is safer. Leaving out companies that use Microsoft or Google only for something like office software cuts their lists by 29% and loses 7 of 142 hits. The second level of the supply chain, taken from the lists of the listed companies, warns far too many. The plain provider name warns nearly everyone.

**What surprised me.** Sorting by the plain number of notices works about as well as sorting by past incidents on the failed provider. Only the comparison among equally talkative companies showed that the past incident adds something of its own.

## Not validated yet
- No supervisor and no bank has used this. The assumption that calls are the scarce resource is mine.
- Banks report only major incidents. Their record per provider may be too thin for this order. The joint report on 2025 explains the peaks of the year with TARGET2, the blackout in Spain and Portugal and two events in May. It never mentions the cloud, although AWS failed in October and Cloudflare in November. So count the reports that name a cloud provider first.
- I do not know what supervisors already do internally.
- The order was picked after the first results. A second test with a plan written before it passed on 61 licensed financial companies, but only just. There are nine hits, two of them only report that Revolut was down, and without these two the order misses the mark. It also cannot be told apart from calling those first that write most.
- The page for real registers was tested with the official samples and invented files, never with a real register.

## What exists already
- Third Party Index shows which companies report trouble while a provider is down. It has no comparison with companies that do not use the provider.
- Mercalli estimates from technical traces such as DNS who is hit.
- Line4 sells supervisors software that reads the registers of information. Other products map supply chains for banks. I found none that publishes how often its warnings were right. Line4 also links incident reports to the register and checks that they agree. I found nobody who describes a comparison of recovery targets and downtimes across banks (searched on 31 December 2026).
- ShadowGraph raises an alarm when several customers of one provider report trouble at once, and publishes its hit rate. StatusGator, IsDown and IncidentHub warn before the official status page, from user reports and other signals. So the alarm is not new. New is only the comparison with the time at which authorities knew.
- Open-source checkers validate a register before a bank files it. They do not use it afterwards.

## How to test it with real data
`public/own.html` does this in the browser, without a server.
1. It reads field 2.8 of past major incident reports. The field names the provider that caused the incident.
2. It reads the supply chain in B_05.02 and groups providers by parent company in B_05.01. Subcontractors are mostly listed only where they support a critical or important function, so expect gaps. Providers with similar names are suggested, the user decides.
3. It replays past outages with the reports that were due before each one began, and with the registers that are loaded now. It counts how many later reporters are among the first calls.
4. It compares the order with no order and with banks that report most. It says so when the order does not beat both.
5. It shows how critical the function is (B_06.01) and how hard the provider is to replace (B_07.01). Both can filter or inform, but they do not change the order, because I could not test that.
6. It compares the recovery target of each critical function (B_06.01, column 0080) with the service downtime in past reports (field 3.16) and lists the banks that reported a longer downtime than their own target. Banks under direct ECB supervision file one register for the whole group, so each downtime is compared with the shortest target of the company that reported it. The result is a question and not a finding. The report names the affected service only in words. Downtime also counts a service that was partly available. Strict targets are missed more easily, because a downtime above two hours is itself one of the thresholds for a report (Delegated Regulation (EU) 2024/1772, Article 9(3)). A bank with a loose target does not show up. The page also names banks that set no target at all.

## What I would do in the first weeks
Run the page on last year's reports of one supervisory team. Count first how many reports name a cloud provider and hold a downtime. If the order does not beat calling the banks that report most, drop it and keep the dependency list and the comparison with the recovery targets. Then show five of the banks that missed their target to the people who supervise them, and ask whether they knew. If it does, ask three supervisors to use it in the next outage and write down whom they called and why.
