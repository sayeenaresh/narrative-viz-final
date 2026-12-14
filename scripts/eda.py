import json
import numpy as np
import pandas as pd
from scipy.stats import spearmanr

df = pd.read_pickle('data/all.pkl')
num = lambda s: pd.to_numeric(s, errors='coerce')

m = df[df.AREA_TYPE == '4']
d = m[m.O_GROUP == 'detailed'].copy()
for c in ['TOT_EMP', 'A_MEDIAN', 'LOC_QUOTIENT']:
    d[c + '_n'] = num(d[c])
dd = d.dropna(subset=['A_MEDIAN_n', 'LOC_QUOTIENT_n', 'TOT_EMP_n'])
tot = m[m.OCC_CODE == '00-0000'].set_index('AREA')
te, tm = num(tot.TOT_EMP), num(tot.A_MEDIAN)

print('Shape')
print('  raw rows, columns:', df.shape)
print('  metro-level rows:', len(m))
print('  metros:', m.AREA.nunique(), '| Puerto Rico:', tot.AREA_TITLE.str.endswith('PR').sum())
print('  detailed occupations:', d.OCC_CODE.nunique(), '| metro x occupation rows:', len(d))
print('  complete rows:', len(dd), '| occupations with any complete row:', dd.OCC_CODE.nunique())

print('Missing values')
print('  ** employment/LQ:', (d.TOT_EMP == '**').sum(), (d.LOC_QUOTIENT == '**').sum())
print('  *  annual median:', (d.A_MEDIAN == '*').sum())
print('  #  annual median top-coded:', (d.A_MEDIAN == '#').sum())
print('  rows with >= 1 field missing:', len(d) - len(dd), f'({(len(d) - len(dd)) / len(d):.1%})')

def summary(s):
    return {'p10': round(float(s.quantile(.1)), 2), 'median': round(float(s.median()), 2), 'p90': round(float(s.quantile(.9)), 2),
            'max': round(float(s.max()), 2), 'skew': round(float(s.skew()), 2)}

cov = dd.groupby('OCC_CODE').size()
per_metro = dd.groupby('AREA').size()
print('Distributions')
print('  LQ:', summary(dd.LOC_QUOTIENT_n), '| log skew:', round(np.log(dd.LOC_QUOTIENT_n[dd.LOC_QUOTIENT_n > 0]).skew(), 2))
print('  LQ >= 1:', f'{(dd.LOC_QUOTIENT_n >= 1).mean():.1%}', '| LQ >= 2:', f'{(dd.LOC_QUOTIENT_n >= 2).mean():.1%}')
print('  annual median wage:', summary(dd.A_MEDIAN_n))
print('  employment per row:', summary(dd.TOT_EMP_n))
print('  metros per occupation:', summary(cov), '| >= 30 metros:', (cov >= 30).sum())
print('  occupations per metro:', summary(per_metro), '| min:', per_metro.min())
print('  metro total employment:', summary(te), '| < 250k:', (te < 250000).sum(), '| >= 250k:', (te >= 250000).sum())
print('  metro all-occupation median:', summary(tm))
print('    highest:', tot.loc[tm.idxmax(), 'AREA_TITLE'], tm.max(), '| lowest:', tot.loc[tm.idxmin(), 'AREA_TITLE'], tm.min())

print('Key observations')
print('  top LQ rows:')
print(d.nlargest(3, 'LOC_QUOTIENT_n')[['AREA_TITLE', 'OCC_TITLE', 'LOC_QUOTIENT_n']].to_string(index=False))
print('  top wage rows:')
print(d.nlargest(3, 'A_MEDIAN_n')[['AREA_TITLE', 'OCC_TITLE', 'A_MEDIAN_n']].to_string(index=False))
print('  Spearman rho, metro size vs metro all-occupation median:', round(spearmanr(te, tm)[0], 2))
g = dd.groupby('OCC_CODE').A_MEDIAN_n
spread = (g.quantile(.9) / g.quantile(.1))[cov >= 30]
print('  within-occupation p90/p10 metro wage ratio, median:', round(spread.median(), 2))

nat = df[(df.AREA_TYPE == '1') & (df.NAICS == '000000')].drop_duplicates('OCC_CODE').set_index('OCC_CODE')
ds = dd[dd.OCC_CODE == '15-2051']
print('  data scientists: national median', nat.loc['15-2051', 'A_MEDIAN'], '| metros:', len(ds),
      '| share of metros below national median:', f"{(ds.A_MEDIAN_n < float(nat.loc['15-2051', 'A_MEDIAN'])).mean():.0%}")

S = pd.DataFrame(json.load(open('data/article_data.json'))['scan'])
print('  correlation scan:', len(S), 'occupations | median rho(LQ, wage):', S.rLQ.median(),
      '| median rho(metro wage level, wage):', S.rMetro.median())
print('  |rho(LQ)| < 0.3:', f'{S.rLQ.between(-.3, .3).mean():.0%}', '| metro level stronger:', f'{(S.rMetro > S.rLQ.abs()).mean():.0%}')
