import re, json, unicodedata
import pandas as pd
import geonamescache

df = pd.read_pickle('data/all.pkl')
tot = df[(df.AREA_TYPE == '4') & (df.OCC_CODE == '00-0000')][['AREA', 'AREA_TITLE']].drop_duplicates()

gc = geonamescache.GeonamesCache(min_city_population=500)
cities = [c for c in gc.get_cities().values() if c['countrycode'] == 'US']

def norm(s):
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().replace('saint ', 'st. ').strip()

idx = {}
for c in cities:
    idx.setdefault((norm(c['name']), c['admin1code']), []).append(c)

manual = {'Urban Honolulu': 'Honolulu', 'Boise City': 'Boise', 'Louisville/Jefferson County': 'Louisville', 'Nashville-Davidson': 'Nashville'}
fixed = {'12700': [-70.30, 41.70]}

out, miss = {}, []
for _, r in tot.iterrows():
    name, st = r.AREA_TITLE.rsplit(', ', 1)
    st = st.split('-')[0]
    if st == 'PR':
        continue
    cands = [p.strip() for p in re.split(r'--|-|/', name)]
    first = manual.get(name.split('--')[0].split('-')[0]) or manual.get(name.split('--')[0])
    if first:
        cands = [first] + cands
    hit = None
    for cn in cands:
        cn = manual.get(cn, cn)
        found = idx.get((norm(cn), st)) or idx.get((norm(cn).replace('st. ', 'saint '), st))
        if found:
            hit = max(found, key=lambda c: c['population'])
            break
    if hit:
        out[r.AREA] = [round(hit['longitude'], 3), round(hit['latitude'], 3)]
    else:
        miss.append(r.AREA_TITLE)

out.update({k: v for k, v in fixed.items() if k in set(tot.AREA)})
json.dump(out, open('data/coords.json', 'w'))
unmatched = [t for a, t in zip(tot.AREA, tot.AREA_TITLE) if a not in out and not t.endswith('PR')]
print(len(out), 'metros located; unmatched:', unmatched)
