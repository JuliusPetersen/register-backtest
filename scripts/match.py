"""Time handling and matching rules. Pure functions, covered by tests/test_match.py."""
import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
TZ = dict(UTC=0, GMT=0, WET=0, WEST=1, BST=1, CET=1, CEST=2, EET=2, EEST=3, MSK=3, EST=-5, EDT=-4, CST=-6, CDT=-5, MST=-7, MDT=-6, PST=-8, PDT=-7,
          AKST=-9, AKDT=-8, HST=-10, IDT=3, SGT=8, HKT=8, JST=9, KST=9, AWST=8, AEST=10, AEDT=11, ACST=9.5, ACDT=10.5, NZST=12, NZDT=13, SAST=2, PKT=5)
CITY = {**{c: 'Europe/' + c for c in 'London Amsterdam Paris Stockholm Berlin Brussels Copenhagen Helsinki Prague Warsaw Madrid Bucharest Lisbon Zurich Sofia Vienna Dublin'.split()},
        **{c: 'Australia/' + c for c in 'Sydney Brisbane Melbourne Adelaide'.split()}, 'Auckland': 'Pacific/Auckland', 'Pacific Time (US & Canada)': 'America/Los_Angeles', 'Eastern Time (US & Canada)': 'America/New_York', 'Central Time (US & Canada)': 'America/Chicago', 'Mountain Time (US & Canada)': 'America/Denver',
        'Arizona': 'America/Phoenix', 'Atlantic Time (Canada)': 'America/Halifax', 'Newfoundland': 'America/St_Johns', 'Jerusalem': 'Asia/Jerusalem', 'Mumbai': 'Asia/Kolkata', 'Jakarta': 'Asia/Jakarta'}
MON = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
NAMES = dict(aws=r'\bamazon\b|\baws\b|us-east-1|us-west-2|eu-west-1|\bec2\b|dynamodb', google=r'\bgoogle\b|\bgcp\b',
             microsoft=r'\bmicrosoft\b|\bazure\b|\bfront door\b|\boffice ?365\b|\bm365\b', cloudflare=r'cloud ?flare')
UPSTREAM = r'(?:cloud|hosting|infrastructure|upstream|third[- ]party|underlying|cdn|external)[\w \-/,]{0,25}(?:provider|vendor|partner|supplier)|(?:provider|vendor|partner|supplier)s? (?:is|are|has|have) (?:experiencing|reported|confirmed|identified)|upstream (?:outage|incident|issue|dependency|service)'
def offset(z):
    m = re.fullmatch(r'(?:GMT|UTC)?([+-])(\d{1,2}):?(\d{2})?', z)
    if m: return (1 if m[1] == '+' else -1) * (int(m[2]) + int(m[3] or 0) / 60)
    return TZ.get(z)
def opened(ts, year, page=None):
    """Opening time in UTC from a history entry such as 'Oct 19, 23:58 - Oct 20, 14:10 PDT'. None when the zone is unknown.
    The zone at the end of the entry belongs to the closing time, and IST has three meanings, so the zone set for the page goes first.
    The year is the closing year, so an entry that starts in a later month than it ends began a year earlier."""
    t = re.sub(r'<[^>]+>', '', ts).strip()
    m = re.match(r'([A-Z][a-z]{2})\s+(\d+),\s+(\d+):(\d+)\b.*?(\S+)$', t)
    if not m: return None
    end = re.search(r'-\s*([A-Z][a-z]{2})\s+\d+,', t)
    if end and MON[m[1]] > MON[end[1]]: year -= 1
    at = datetime(year, MON[m[1]], int(m[2]), int(m[3]), int(m[4]))
    if page in CITY: return at.replace(tzinfo=ZoneInfo(CITY[page])).astimezone(timezone.utc).replace(tzinfo=None)
    off = offset(m[5])
    return None if off is None else at - timedelta(hours=off)
def window(o, shift_days=0):
    f = lambda s: datetime.strptime(s, '%Y-%m-%dT%H:%M') + timedelta(days=shift_days)
    return f(o['start']) - timedelta(hours=1), f(o['end']) + timedelta(hours=2)
def overlaps(a, b): return a[0] < b[1] and b[0] < a[1]
def names(provider, rows): return [r for r in rows if re.search(NAMES[provider].split('|us-east')[0], r['name'], re.I)]
def blames(provider, text):
    """'named' when the text names the provider, 'upstream' when it only points to a supplier, else None."""
    if re.search(NAMES[provider], text, re.I): return 'named'
    return 'upstream' if re.search(UPSTREAM, text, re.I) else None
