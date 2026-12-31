"""Runs all Python tests without a test library."""
import json, sys, unittest
sys.path.insert(0, 'scripts'); n = 0
for f in ('test_order', 'test_alarm'):
    ns = {}; exec(open(f'tests/{f}.py').read(), ns)
    for k, v in list(ns.items()):
        if k.startswith('test_'): v(); n += 1
ns = {'__name__': 'm'}; exec(open('tests/test_match.py').read(), ns); r = unittest.TextTestRunner(verbosity=0, stream=open('/dev/null', 'w')).run(unittest.defaultTestLoader.loadTestsFromTestCase(ns['T'])); assert r.wasSuccessful(), r.failures + r.errors; n += r.testsRun
fix = json.load(open('data/corrections.json')); assert all(v['why'] and v['is'] in ('none', 'named', 'upstream') for v in fix.values()); n += 1
print(n, 'python tests passed')
