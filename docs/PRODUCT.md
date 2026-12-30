# Product notes

**Who it is for.** An IT risk supervisor on the day a large cloud provider fails. Several hundred supervised companies use that provider. The phone and the inbox allow a few dozen questions in the first hours.

**The job.** Decide whom to ask first, with data that is already there.

**Why now.** BaFin wrote in May 2025 that register data can help to identify potentially affected companies and warn them early. The European supervisory authorities wrote in June 2026 that they want to analyse the register together with major incident reports. I found no published test of whether that works.

**What I tried and dropped.** The country field helps in some outages and misleads in others. The purpose field ("hosting", "infrastructure") and the second level of the supply chain changed next to nothing. The plain provider name warns nearly everyone.

**What surprised me.** Sorting by the plain number of notices works about as well as sorting by past incidents on the failed provider. Only the comparison among equally talkative companies showed that the past incident adds something of its own.

## Not validated yet
- No supervisor and no bank has used this. The assumption that calls are the scarce resource is mine.
- Banks report only major incidents. Their record per provider may be too thin for this order.
- I do not know what supervisors already do internally.
- The order was picked after the first results. A real test needs outages after 30 December 2026.

## What exists already
- Third Party Index shows which companies report trouble while a provider is down. It has no comparison with companies that do not use the provider.
- Mercalli estimates from technical traces such as DNS who is hit.
- Commercial products map supply chains for banks. I found none that publishes how often its warnings were right.

## How I would test it with real data
1. Field 2.8 of past major incident reports names the provider that caused the incident, with its identification code.
2. The same code is in column B_05.02.0030 of the register of information, for every rank of the supply chain.
3. Replay past outages. Sort the banks with what was known that day. Count how many later reporters are in the first 20.
4. Compare with the register alone and with banks that report equally often. Drop the idea if it does not beat both.
