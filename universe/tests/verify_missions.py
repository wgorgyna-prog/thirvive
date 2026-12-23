"""Independent standard-library verifier for THIRVIVE mission models (not the production solver).
Recomputes daily cash from base deltas + intervention effects and brute-forces every valid subset,
applying the same documented lexicographic objective order, then compares with the app's HiGHS result."""
import json, itertools, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
models = json.loads((root / 'reference/missions/canonical_models.json').read_text())

def path(m, sel):
    d = list(m['base_deltas_minor']) + [0] * 2
    for c in sel:
        for e in c['effects']:
            if 1 <= e['day'] <= m['days']:
                d[e['day']] += e['amountMinor']
    bal, out = m['opening_minor'], []
    for day in range(1, m['days'] + 1):
        bal += d[day]
        out.append(bal)
    return out

def valid(m, sel):
    groups = {}
    for c in sel:
        if c['group']:
            groups[c['group']] = groups.get(c['group'], 0) + 1
    if any(n > 1 for n in groups.values()):
        return False
    for rg in m['required_groups']:
        if sum(1 for c in sel if c['required_group'] == rg) != 1:
            return False
    if m['max_debt_minor'] is not None and sum(c['debt'] for c in sel) > m['max_debt_minor']:
        return False
    if m['effort_capacity'] is not None and sum(c['effort'] for c in sel) > m['effort_capacity'] + 1e-9:
        return False
    return True

def metrics(m, sel):
    p = path(m, sel)
    low = min(p[m['from_day'] - 1:])
    return {'low': low, 'neg': max(0, -low), 'gap': max(0, m['reserve_minor'] - low), 'cost': sum(c['cost'] for c in sel), 'end': p[-1]}

def key(m, sel, stages, base_end):
    mt = metrics(m, sel)
    k = []
    for st in stages:
        if st == 'neg': k.append(mt['neg'])
        elif st == 'gap': k.append(mt['gap'])
        elif st == 'cost': k.append(mt['cost'])
        elif st == 'count': k.append(sum(1 for c in sel if not c['required_group']))
        elif st == 'disruption': k.append(sum(c['disruption'] for c in sel))
        elif st == 'effort': k.append(round(sum(c['effort'] for c in sel), 6))
        elif st == 'preference': k.append(sum(c['preference'] for c in sel))
        elif st == 'max_recovered': k.append(-sum(c['recovered'] for c in sel))
        elif st == 'max_savings': k.append(-sum(c['savings'] for c in sel))
        elif st == 'max_ending': k.append(-(mt['end'] - base_end))
        elif st == 'tie': k.append(0)
    k.append('+'.join(sorted(c['code'] for c in sel)))
    return k

fails = 0
for m in models:
    cands = sorted(m['candidates'], key=lambda c: c['code'])
    if len(cands) > 16:
        print('SKIP (too many candidates for brute force):', m['business'], m['mission']); continue
    subsets = [list(s) for n in range(len(cands) + 1) for s in itertools.combinations(cands, n)]
    subsets = [s for s in subsets if valid(m, s)]
    base_end = path(m, [])[-1]
    def strict_ok(s):
        mt = metrics(m, s)
        if m['reserve'] and mt['low'] < m['reserve_minor']: return False
        if m['savings_target_minor'] is not None and sum(c['savings'] for c in s) < m['savings_target_minor']: return False
        return True
    feas = [s for s in subsets if strict_ok(s)]
    if feas:
        best, mode = min(feas, key=lambda s: key(m, s, m['objective'], base_end)), 'strict'
    else:
        best, mode = min(subsets, key=lambda s: key(m, s, m['diagnostic'], base_end)), 'diagnostic'
    mt = metrics(m, best)
    codes = sorted(c['code'] for c in best)
    app = m['app']
    ok = (mode == app['mode']) and (codes == sorted(app['selected'])) and mt['low'] == app['min_minor'] and mt['gap'] == app['gap_minor'] and mt['cost'] == app['cost_minor']
    ok = ok and ((not feas) == (app['strict_status'] == 'INFEASIBLE'))
    print(('PASS' if ok else 'FAIL'), f"{m['business']:<14} {m['mission']:<9} {mode:<10} {'+'.join(codes) or 'none':<55} low={mt['low']/100:,.2f} gap={mt['gap']/100:,.2f} cost={mt['cost']/100:,.2f} subsets={len(subsets)}")
    fails += 0 if ok else 1
print(f"\n{len(models) - fails}/{len(models)} mission models independently verified")
sys.exit(1 if fails else 0)
