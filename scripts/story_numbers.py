import json
import pandas as pd

D = json.load(open('data/article_data.json'))
M = {m['id']: m for m in D['metros']}

res = []
for o in D['occs']:
    r = pd.DataFrame(D['rows'][o['code']], columns=['id', 'emp', 'lq', 'med', 'p25', 'p75']).dropna(subset=['lq', 'med'])
    r['rel'] = r.med / r.id.map(lambda i: M[i]['med'])
    A, B = r[r.lq >= 1], r[r.lq < 1]
    res.append(dict(label=o['label'], nA=len(A), nB=len(B),
                    P1A=(A.med > o['natMed']).mean(), P1B=(B.med > o['natMed']).mean(),
                    P2A=(A.rel > o['natRatio']).mean(), P2B=(B.rel > o['natRatio']).mean()))
R = pd.DataFrame(res)
print(R.round(3).to_string(index=False))
for e, name in [('1', 'above national median'), ('2', 'above national relative pay')]:
    gap = R['P' + e + 'A'] - R['P' + e + 'B']
    print(f'{name}: concentrated metros lead for {(gap > 0).sum()} of {len(R)}; mean gap {gap.mean() * 100:.1f} pts')

S = pd.DataFrame(D['scan'])
print('scan:', len(S), 'occupations | median rho(LQ):', S.rLQ.median(), '| median rho(metro):', S.rMetro.median(),
      '| |rho(LQ)| < 0.3:', round(S.rLQ.between(-.3, .3).mean(), 3), '| metro stronger:', round((S.rMetro > S.rLQ.abs()).mean(), 3))
