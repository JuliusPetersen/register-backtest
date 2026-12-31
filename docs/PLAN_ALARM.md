# Plan for a third test, public status pages as an early alarm, written on 31 December 2026 before it was computed

**Why.** The Bank of England and the FCA [wrote to Parliament](https://committees.parliament.uk/publications/55702/documents/309620/default) that they learned of the Google outage in London at 09:09 British time, about two hours after it began, through affected firms. While checking the times I saw that Elastic had named Google in London on its public status page at 07:51. That is one case, found by looking. This test asks how often it works and how often it rings for nothing.

**Data.** The 763 companies of the first test, all unplanned notices from June 2025 to 28 December 2026. A notice counts when its title or its last message names the provider. That is all the monthly history shows, so notices that name the provider only in between are missed. For each of these notices the single page is read. The time is that of the first update that names the provider, as the status system stored it. A time that a company entered later by hand does not count.

**Alarm.** Three different companies name the same provider within 60 minutes. The alarm time is the time of the third. After an alarm, the next one for this provider needs 24 quiet hours.

**What is reported.**
- For each of the 22 outages, whether an alarm rang between its start and its end, and how many minutes after the start.
- The number of alarms outside the 22 outages. Each is read. It is called real when the provider's own history or the notices show an incident at the provider at that time, and false otherwise.
- The same with two and with five companies.
- For outages where the provider's own first public notice has a stored time, how that compares.

**Limits, stated in advance.** The rule of three companies and 60 minutes is a guess that I did not tune. The London case is known, so it does not count as a test of the idea.
