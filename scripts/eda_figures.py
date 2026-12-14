import json, numpy as np, pandas as pd, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
plt.rcParams['font.family'] = ['sans-serif']
plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Bitstream Vera Sans', 'Computer Modern Sans Serif', 'Lucida Grande', 'Verdana', 'Geneva', 'Lucid', 'Arial', 'Helvetica', 'Avant Garde', 'sans-serif']
from scipy.stats import spearmanr
import os
OUT = 'figures/'; os.makedirs(OUT, exist_ok=True)
BOX = dict(boxstyle='square', fc='white', ec='black')
ARROW = dict(arrowstyle='->')
def note(ax, text, x, y, **k): ax.text(x, y, text, transform=ax.transAxes, va='top', bbox=BOX, **k)

df = pd.read_pickle('data/all.pkl')
m = df[df.AREA_TYPE == '4']; d = m[m.O_GROUP == 'detailed'].copy()
num = lambda s: pd.to_numeric(s, errors='coerce')
for c in ['TOT_EMP', 'A_MEDIAN', 'LOC_QUOTIENT']: d[c + 'n'] = num(d[c])
dd = d.dropna(subset=['A_MEDIANn', 'LOC_QUOTIENTn', 'TOT_EMPn'])
tot = m[m.OCC_CODE == '00-0000'].set_index('AREA'); te = num(tot.TOT_EMP); tm = num(tot.A_MEDIAN)

steps = [('Raw OEWS file', 413527), ('Metro-level rows', 150023), ('Detailed occupations\nin metros', 141015), ('Complete rows used', 136276)]
fig, ax = plt.subplots(figsize=(10, 4.2)); y = np.arange(len(steps))[::-1]
ax.barh(y, [v for _, v in steps])
for yi, (_, v) in zip(y, steps): ax.text(v + 5000, yi, f'{v:,}', va='center')
ax.set_yticks(y); ax.set_yticklabels([l for l, _ in steps]); ax.set_xlim(0, 520000); ax.set_xlabel('Rows')
ax.set_title('Figure 1. From 413,527 raw rows to 136,276 metro x occupation rows')
note(ax, 'Kept: 393 metros (AREA_TYPE = 4),\nall industries, 824 detailed occupations', 0.50, 0.72)
note(ax, 'Dropped as missing (BLS codes):\n** employment & LQ suppressed: 2,924\n*  annual median not released: 1,699\n#  median top-coded: 208 (mostly physicians)\n= 4,739 rows (3.4%) with >= 1 field missing', 0.50, 0.48)
fig.tight_layout(); fig.savefig(OUT + 'fig1_pipeline.png', dpi=200); plt.close()

lq = dd.LOC_QUOTIENTn
fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 4.4))
a1.hist(lq, bins=200); a1.set_title('Figure 2a. LQ, linear scale'); a1.set_xlabel('Location quotient'); a1.set_ylabel('Metro x occupation rows')
a1.annotate('Max 364.5: textile machine\noperators, Dalton, GA', xy=(364.5, 300), xytext=(150, 30000), arrowprops=ARROW, bbox=BOX)
note(a1, 'Skewness = 48\nAlmost every row is\nin the first bar', 0.45, 0.95)
a2.hist(lq, bins=np.logspace(np.log10(0.02), np.log10(400), 70)); a2.set_xscale('log')
a2.axvline(1, color='k', ls='--'); a2.set_title('Figure 2b. LQ, log scale'); a2.set_xlabel('Location quotient (log scale)')
a2.annotate('LQ = 1\n(national share)', xy=(1, 15000), xytext=(0.04, 14000), arrowprops=ARROW)
note(a2, 'Log skewness = 0.61\nLQ >= 1: 48.6% of rows\nLQ >= 2: 11.0%', 0.62, 0.95)
fig.tight_layout(); fig.savefig(OUT + 'fig2_lq.png', dpi=200); plt.close()

w = dd.A_MEDIANn / 1000
fig, ax = plt.subplots(figsize=(10, 4.4)); ax.hist(w, bins=np.arange(0, 300, 4))
ax.axvline(57.9, color='k', ls='--'); ax.set_xlim(0, 300)
ax.annotate('Median \\$57,900', xy=(57.9, 13000), xytext=(75, 13000), arrowprops=ARROW)
ax.set_xlabel('Annual median wage (\\$ thousands, axis cut at \\$300k)'); ax.set_ylabel('Metro x occupation rows')
ax.set_title('Figure 3. Distribution of annual median wages')
note(ax, 'Skewness = 3.7\n10th-90th percentile: \\$35,400 - \\$106,530\nTail runs to \\$762,360 (surgeons, radiologists)\n208 more wages top-coded (#)\n-> use medians and rank correlations', 0.48, 0.95)
fig.tight_layout(); fig.savefig(OUT + 'fig3_wages.png', dpi=200); plt.close()

cov = dd.groupby('OCC_CODE').size()
fig, ax = plt.subplots(figsize=(10, 4.4))
ax.hist(cov[cov < 30], bins=np.arange(0, 400, 10), color='C7', label='< 30 metros (dropped from scan)')
ax.hist(cov[cov >= 30], bins=np.arange(0, 400, 10), color='C0', label='>= 30 metros (668 kept)')
ax.axvline(30, color='k', ls='--'); ax.legend(loc='upper center')
ax.set_xlabel('Metros with complete data for the occupation'); ax.set_ylabel('Occupations')
ax.set_title('Figure 4. Metros per occupation (816 occupations with any complete row)')
note(ax, 'Threshold: 30 metros\nMedian occupation: 131 metros\n10% of occupations: <= 15 metros', 0.68, 0.95)
fig.tight_layout(); fig.savefig(OUT + 'fig4_coverage.png', dpi=200); plt.close()

fig, ax = plt.subplots(figsize=(10, 4.8)); big = te >= 250000
ax.scatter(te[~big], tm[~big] / 1000, s=12, label='< 250,000 jobs (289 metros)')
ax.scatter(te[big], tm[big] / 1000, s=12, label='>= 250,000 jobs (104 metros)')
ax.set_xscale('log'); ax.axhline(50.98, color='k', ls=':', label='U.S. all-occupation median \\$50,980')
sj = tot.index[tot.AREA_TITLE.str.startswith('San Jose')][0]; gy = tm.idxmin()
ax.annotate('San Jose, CA: \\$84,050', xy=(te[sj], tm[sj] / 1000), xytext=(1.5e5, 80), arrowprops=ARROW)
ax.annotate('Guayama, PR: \\$25,260', xy=(te[gy], tm[gy] / 1000), xytext=(te[gy] * 3, 28), arrowprops=ARROW)
rho = spearmanr(te, tm)[0]
note(ax, f'Spearman rho (size, wage level) = {rho:.2f}\nHighest / lowest = {tm.max()/tm.min():.1f}x\n-> relative pay measure', 0.60, 0.32)
ax.set_xlabel('Metro total employment (log scale)'); ax.set_ylabel('All-occupation median wage (\\$ thousands)')
ax.legend(loc='upper left'); ax.set_title('Figure 5. Metro wage level vs. metro size')
fig.tight_layout(); fig.savefig(OUT + 'fig5_metro_wage.png', dpi=200); plt.close()

S = pd.DataFrame(json.load(open('data/article_data.json'))['scan']); b = np.arange(-0.8, 1.0, 0.04)
fig, ax = plt.subplots(figsize=(10, 4.4))
ax.hist(S.rLQ, bins=b, alpha=0.6, label='Wage vs. concentration (LQ)')
ax.hist(S.rMetro, bins=b, alpha=0.6, label='Wage vs. metro all-occupation median')
for v, c, xt, yt in [(S.rLQ.median(), 'C0', -0.62, 60), (S.rMetro.median(), 'C1', 0.80, 70)]:
    ax.axvline(v, color=c, ls='--')
    ax.annotate(f'median {v:+.2f}', xy=(v, yt - 5), xytext=(xt, yt), color=c, arrowprops=dict(arrowstyle='->', color=c))
ax.set_xlabel('Spearman rho across metros (one value per occupation)'); ax.set_ylabel('Occupations (n = 668)')
ax.legend(loc='upper left'); ax.set_title('Figure 6. Initial correlation scan across 668 occupations')
note(ax, '81% of occupations: |rho(LQ)| < 0.3\nMetro wage level is the stronger\ncorrelate for 94% of occupations', 0.03, 0.62)
fig.tight_layout(); fig.savefig(OUT + 'fig6_scan.png', dpi=200); plt.close()
print('done')
