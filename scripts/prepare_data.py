import json, os
import numpy as np
import pandas as pd
from scipy.stats import spearmanr

df = pd.read_pickle('data/all.pkl')
num = lambda s: pd.to_numeric(s, errors='coerce')

REGION = {**{s: 'Northeast' for s in 'CT ME MA NH RI VT NJ NY PA'.split()},
          **{s: 'Midwest' for s in 'IL IN MI OH WI IA KS MN MO NE ND SD'.split()},
          **{s: 'South' for s in 'DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX'.split()},
          **{s: 'West' for s in 'AZ CO ID MT NV NM UT WY AK CA HI OR WA'.split()}}

CURATED = {
    '15-2051': ('Data Scientists', 'Tech & data'), '15-1252': ('Software Developers', 'Tech & data'),
    '15-1211': ('Computer Systems Analysts', 'Tech & data'), '15-1212': ('Information Security Analysts', 'Tech & data'),
    '15-1254': ('Web Developers', 'Tech & data'), '15-1244': ('Network & Systems Administrators', 'Tech & data'),
    '15-2031': ('Operations Research Analysts', 'Tech & data'), '15-2041': ('Statisticians', 'Tech & data'),
    '13-2011': ('Accountants & Auditors', 'Business'), '13-2051': ('Financial & Investment Analysts', 'Business'),
    '13-1111': ('Management Analysts', 'Business'), '13-1161': ('Market Research Analysts', 'Business'),
    '13-1082': ('Project Management Specialists', 'Business'), '13-1071': ('HR Specialists', 'Business'),
    '13-1081': ('Logisticians', 'Business'),
    '17-2141': ('Mechanical Engineers', 'Engineering & science'), '17-2051': ('Civil Engineers', 'Engineering & science'),
    '17-2071': ('Electrical Engineers', 'Engineering & science'), '17-2112': ('Industrial Engineers', 'Engineering & science'),
    '17-2011': ('Aerospace Engineers', 'Engineering & science'), '19-2031': ('Chemists', 'Engineering & science'),
    '29-1141': ('Registered Nurses', 'Health & education'), '29-1051': ('Pharmacists', 'Health & education'),
    '29-1123': ('Physical Therapists', 'Health & education'), '25-2021': ('Elementary School Teachers', 'Health & education'),
    '27-1024': ('Graphic Designers', 'Creative & media'), '27-3031': ('Public Relations Specialists', 'Creative & media'),
}

nat = df[(df.AREA_TYPE == '1') & (df.NAICS == '000000')].drop_duplicates('OCC_CODE').set_index('OCC_CODE')
NAT_ALL = float(nat.loc['00-0000', 'A_MEDIAN'])
m = df[df.AREA_TYPE == '4'].copy()
tot = m[m.OCC_CODE == '00-0000'].set_index('AREA')
coords = json.load(open('data/coords.json'))

metros = []
for a, r in tot.iterrows():
    name, st = r.AREA_TITLE.rsplit(', ', 1)
    s0 = st.split('-')[0]
    metros.append(dict(id=a, name=r.AREA_TITLE, short=name.split('-')[0].split('/')[0] + ', ' + s0, state=s0,
                       region=REGION.get(s0, 'Puerto Rico'), emp=int(float(r.TOT_EMP)), med=int(float(r.A_MEDIAN)),
                       xy=coords.get(a)))
mt = pd.DataFrame(metros).set_index('id')

d = m[m.O_GROUP == 'detailed'].copy()
for c in ['TOT_EMP', 'A_MEDIAN', 'LOC_QUOTIENT', 'A_PCT25', 'A_PCT75']:
    d[c + '_n'] = num(d[c])
d['metro_med'] = d.AREA.map(mt.med)
dd = d.dropna(subset=['A_MEDIAN_n', 'LOC_QUOTIENT_n', 'TOT_EMP_n'])

scan = []
for occ, g in dd.groupby('OCC_CODE'):
    if len(g) < 30:
        continue
    scan.append(dict(code=occ, title=g.OCC_TITLE.iloc[0], n=len(g),
                     rLQ=round(spearmanr(g.LOC_QUOTIENT_n, g.A_MEDIAN_n)[0], 3),
                     rMetro=round(spearmanr(g.metro_med, g.A_MEDIAN_n)[0], 3),
                     rAdj=round(spearmanr(g.LOC_QUOTIENT_n, g.A_MEDIAN_n / g.metro_med)[0], 3)))

def val(x):
    return None if np.isnan(x) else x

occs, rows = [], {}
for code, (label, fam) in CURATED.items():
    g = d[d.OCC_CODE == code]
    occs.append(dict(code=code, label=label, family=fam, title=nat.loc[code, 'OCC_TITLE'],
                     natMed=int(float(nat.loc[code, 'A_MEDIAN'])), natEmp=int(float(nat.loc[code, 'TOT_EMP'])),
                     natRatio=round(float(nat.loc[code, 'A_MEDIAN']) / NAT_ALL, 4),
                     nMetros=int(g.dropna(subset=['A_MEDIAN_n', 'LOC_QUOTIENT_n']).shape[0]),
                     suppressed=int((g.A_MEDIAN_n.isna() | g.LOC_QUOTIENT_n.isna()).sum())))
    rows[code] = [[r.AREA,
                   None if np.isnan(r.TOT_EMP_n) else int(r.TOT_EMP_n),
                   None if np.isnan(r.LOC_QUOTIENT_n) else round(r.LOC_QUOTIENT_n, 2),
                   None if np.isnan(r.A_MEDIAN_n) else int(r.A_MEDIAN_n),
                   None if np.isnan(r.A_PCT25_n) else int(r.A_PCT25_n),
                   None if np.isnan(r.A_PCT75_n) else int(r.A_PCT75_n)] for r in g.itertuples()]

out = dict(source='U.S. Bureau of Labor Statistics, OEWS May 2025 (all_data_M_2025.xlsx)',
           natAllMedian=NAT_ALL,
           metros=[{**v, 'id': k} for k, v in mt.to_dict('index').items()],
           occs=occs, rows=rows, scan=scan)
text = json.dumps(out, separators=(',', ':'))
open('data/article_data.json', 'w').write(text)
open('data/article_data.js', 'w').write('window.ARTICLE_DATA=' + text + ';\n')
print(len(metros), 'metros,', len(occs), 'curated occupations,', len(scan), 'occupations scanned,',
      os.path.getsize('data/article_data.json') // 1024, 'KB')
