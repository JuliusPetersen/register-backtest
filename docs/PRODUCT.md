# Product notes

**Who it is for.** An IT risk supervisor on the day a large cloud provider fails. Several hundred supervised companies use that provider. The phone and the inbox allow a few dozen questions in the first hours.

**The job.** Decide whom to ask first, with data that is already there.

**Why now.** BaFin wrote in January 2025 that register data can help to identify potentially affected companies and warn them early. The European supervisory authorities wrote in June 2026 that they want to analyse the register together with major incident reports. I found no published test of whether that works.

**What I tried and dropped.** The country field helps in some outages and misleads in others. The purpose field is safer. Leaving out companies that use Microsoft or Google only for something like office software cuts their lists by 29% and loses 7 of 142 hits. The second level of the supply chain, taken from the lists of the listed companies, warns far too many. The plain provider name warns nearly everyone.

**What surprised me.** Sorting by the plain number of notices works about as well as sorting by past incidents on the failed provider. Only the comparison among equally talkative companies showed that the past incident adds something of its own.

## Not validated yet
- No supervisor and no bank has used this. The assumption that calls are the scarce resource is mine.
- Banks report only major incidents. Their record per provider may be too thin for this order.
- I do not know what supervisors already do internally.
- The order was picked after the first results. A second test with a plan written before supports it on 61 licensed financial companies, but with nine hits only.
- The page for real registers was tested with the official samples and invented files, never with a real register.

## What exists already
- Third Party Index shows which companies report trouble while a provider is down. It has no comparison with companies that do not use the provider.
- Mercalli estimates from technical traces such as DNS who is hit.
- Line4 sells supervisors software that reads the registers of information. Other products map supply chains for banks. I found none that publishes how often its warnings were right.
- ShadowGraph raises an alarm when several customers of one provider report trouble at once, and publishes its hit rate. StatusGator, IsDown and IncidentHub warn before the official status page, from user reports and other signals. So the alarm is not new. New is only the comparison with the time at which the authorities knew.
- Open-source checkers validate a register before a bank files it. They do not use it afterwards.

## How to test it with real data
`public/own.html` does this in the browser, without a server.
1. It reads field 2.8 of past major incident reports. The field names the provider that caused the incident.
2. It reads the supply chain in B_05.02 and groups providers by parent company in B_05.01. Subcontractors are mostly listed only where they support a critical or important function, so expect gaps. Providers with similar names are suggested, the user decides.
3. It replays past outages with what was known that day and counts how many later reporters are among the first calls.
4. It compares the order with no order and with banks that report most. It says so when the order does not beat both.
5. It shows how critical the function is (B_06.01) and how hard the provider is to replace (B_07.01). Both can filter or inform, but they do not change the order, because I could not test that.

## What I would do in the first weeks
Run the page on last year's reports of one supervisory team. If the order does not beat calling the banks that report most, drop it and keep only the dependency list. If it does, ask three supervisors to use it in the next outage and write down whom they called and why.
