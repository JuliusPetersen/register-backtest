"""Call order: whom to call first when a provider fails. Pure functions, covered by tests/test_order.py."""
def reached(groups, calls):
    """Expected number of hit suppliers reached after `calls` calls. groups: [(size, hits), ...] in call order; order inside a group is random."""
    got = 0.0
    for size, hits in groups:
        if calls <= 0: break
        take = min(size, calls); got += hits * take / size if size else 0; calls -= take
    return got
def needed(groups, share):
    """Smallest number of calls after which the expected share of hit suppliers is reached. None when nobody was hit."""
    total = sum(h for _, h in groups)
    if not total: return None
    n = 0
    while reached(groups, n) + 1e-9 < share * total: n += 1
    return n
def by_past(rows):
    """Group rows (dicts with past and hit) by number of past incidents, most first."""
    out = {}
    for r in rows: s = out.setdefault(r['past'], [0, 0]); s[0] += 1; s[1] += bool(r['hit'])
    return [tuple(out[k]) for k in sorted(out, reverse=True)]
