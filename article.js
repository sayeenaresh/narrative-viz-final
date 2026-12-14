// Where the jobs are isn't where the money is — D3 v7 article script.
// Data: data/article_data.json (built by scripts/prepare_data.py from BLS OEWS May 2025).
{
const fmt$ = v => '$' + d3.format(',')(Math.round(v));
const fmtK = v => '$' + Math.round(v / 1000) + 'k';
const fmtR = v => d3.format('.2f')(v) + '×';
const pct = v => Math.round(v * 100) + '%';
const sgn = v => !Number.isFinite(v) ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const state = {occ: '15-2051', region: 'All regions', size: 'all', measure: 'usd', cut: 1, event: 'nat', bars: 'ends', pin: null, hover: null};
let D, M, US, OCC = {}, C = {};

// ---------- helpers ----------
function spearman(x, y) {
  const rank = a => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(a.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
  const rx = rank(x), ry = rank(y), mx = d3.mean(rx), my = d3.mean(ry);
  let n = 0, a = 0, b = 0; rx.forEach((v, i) => { n += (v - mx) * (ry[i] - my); a += (v - mx) ** 2; b += (ry[i] - my) ** 2; });
  return n / Math.sqrt(a * b);
}
function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN, NaN];
  const p = k / n, den = 1 + z * z / n, c = (p + z * z / (2 * n)) / den, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den;
  return [p, Math.max(0, c - h), Math.min(1, c + h)];
}
function passFilter(m) {
  if (state.region !== 'All regions' && m.region !== state.region) return false;
  if (state.size === 'big' && m.emp < 250000) return false;
  if (state.size === 'small' && m.emp >= 250000) return false;
  return true;
}
function rowsFor(code, filtered = true) {
  const o = OCC[code];
  return D.rows[code].map(r => ({id: r[0], emp: r[1], lq: r[2], med: r[3], p25: r[4], p75: r[5], m: M.get(r[0])}))
    .filter(r => r.lq != null && r.med != null && (!filtered || passFilter(r.m)))
    .map(r => (r.rel = r.med / r.m.med, r.val = state.measure === 'usd' ? r.med : r.rel, r.A = r.lq >= state.cut, r.o = o, r));
}
const refVal = o => state.measure === 'usd' ? o.natMed : o.natRatio;
const fmtVal = v => state.measure === 'usd' ? fmt$(v) : fmtR(v);
const measureName = () => state.measure === 'usd' ? 'median annual wage' : 'relative pay';
const refLabel = () => state.measure === 'usd' ? 'U.S. median wage' : 'U.S. relative pay';
const STATE_ABBR = {Alabama:'AL',Alaska:'AK',Arizona:'AZ',Arkansas:'AR',California:'CA',Colorado:'CO',Connecticut:'CT',Delaware:'DE','District of Columbia':'DC',Florida:'FL',Georgia:'GA',Hawaii:'HI',Idaho:'ID',Illinois:'IL',Indiana:'IN',Iowa:'IA',Kansas:'KS',Kentucky:'KY',Louisiana:'LA',Maine:'ME',Maryland:'MD',Massachusetts:'MA',Michigan:'MI',Minnesota:'MN',Mississippi:'MS',Missouri:'MO',Montana:'MT',Nebraska:'NE',Nevada:'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM','New York':'NY','North Carolina':'NC','North Dakota':'ND',Ohio:'OH',Oklahoma:'OK',Oregon:'OR',Pennsylvania:'PA','Rhode Island':'RI','South Carolina':'SC','South Dakota':'SD',Tennessee:'TN',Texas:'TX',Utah:'UT',Vermont:'VT',Virginia:'VA',Washington:'WA','West Virginia':'WV',Wisconsin:'WI',Wyoming:'WY'};
const REGION_OF = Object.fromEntries([['Northeast','CT ME MA NH RI VT NJ NY PA'],['Midwest','IL IN MI OH WI IA KS MN MO NE ND SD'],['South','DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX'],['West','AZ CO ID MT NV NM UT WY AK CA HI OR WA']].flatMap(([r, list]) => list.split(' ').map(a => [a, r])));
const filterText = () => [state.region !== 'All regions' ? state.region : null, state.size === 'big' ? 'large metros' : state.size === 'small' ? 'smaller metros' : null].filter(Boolean).join(', ') || 'all metros';
function readColors() {
  const p = document.createElement('i'); document.body.appendChild(p);
  for (const k of ['a', 'b', 'mid', 'ink', 'panel', 'rule']) { p.style.color = `var(--${k})`; C[k] = getComputedStyle(p).color; }
  p.remove();
  C.div = d3.scaleDiverging([-2, 0, 2], d3.piecewise(d3.interpolateLab, [C.b, C.mid, C.a])).clamp(true);
  const g = `linear-gradient(90deg,${d3.range(0, 1.01, .1).map(t => C.div(-2 + 4 * t)).join(',')})`;
  for (const id of ['lqGrad', 'lqGrad2']) document.getElementById(id).style.background = g;
}
const lqColor = lq => C.div(Math.log2(lq));

// ---------- tooltip + linked highlight ----------
const tip = document.getElementById('tip');
function showTip(ev, html) {
  tip.innerHTML = html; tip.style.opacity = 1;
  const w = tip.offsetWidth, h = tip.offsetHeight; let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14; if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() { tip.style.opacity = 0; }
function metroTip(r) {
  return `<b>${esc(r.m.name)}</b><br>${esc(r.o.label)}<br><span class="k">Median wage</span> ${fmt$(r.med)}<br>` +
    `<span class="k">Relative pay</span> ${fmtR(r.rel)} <span class="k">(U.S. ${fmtR(r.o.natRatio)})</span><br>` +
    `<span class="k">Location quotient</span> ${r.lq.toFixed(2)}<br><span class="k">Jobs</span> ${d3.format(',')(r.emp ?? 0)}` +
    `<br><span class="k">Metro all-jobs median</span> ${fmt$(r.m.med)}`;
}
function highlight() {
  const on = new Set([state.hover, state.pin].filter(Boolean));
  document.querySelectorAll('[data-id]').forEach(el => {
    const hit = on.has(el.dataset.id); el.classList.toggle('on', hit);
    if (hit && el.parentNode && el.tagName !== 'g' && !el.matches(':hover') && el.nextSibling) el.parentNode.appendChild(el);
  });
}
function bindMetro(sel) {
  sel.attr('data-id', d => d.id).style('cursor', 'pointer')
    .on('mouseenter', (ev, d) => { state.hover = d.id; highlight(); showTip(ev, metroTip(d)); })
    .on('mousemove', (ev, d) => showTip(ev, metroTip(d)))
    .on('mouseleave', () => { state.hover = null; highlight(); hideTip(); })
    .on('click', (ev, d) => { state.pin = state.pin === d.id ? null : d.id; document.getElementById('metroFind').value = state.pin ? d.m.short : ''; renderAll(); });
}
function svgIn(id, h) {
  const el = document.getElementById(id); const W = el.clientWidth || 700;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${h}`).attr('height', h);
  svg.selectAll('*').remove(); return [svg, W];
}

// ---------- HERO: 668 occupations, two beeswarm rows ----------
function renderHero() {
  const narrow = document.getElementById('hero').clientWidth < 560;
  const H = narrow ? 350 : 340, [svg, W] = svgIn('hero', H), m = {l: 14, r: 14};
  const x = d3.scaleLinear([-0.75, 0.9], [m.l, W - m.r]);
  const rows = [{key: 'rLQ', y: 108, name: 'Pay vs. concentration (location quotient)'}, {key: 'rMetro', y: 250, name: 'Pay vs. the metro’s all-jobs wage level'}];
  const r = narrow ? 1.9 : 2.6, sel = state.occ, cur = new Set(D.occs.map(o => o.code));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(narrow ? 5 : 9).tickFormat(d3.format('+.1~f')));
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 20).attr('y2', H - 22).attr('stroke', 'var(--rule)');
  svg.append('text').attr('class', 'lbl2').attr('x', x(0) + 4).attr('y', 14).text('← negative · near zero · positive →').attr('x', x(0)).attr('text-anchor', 'middle');
  const pos = {};
  rows.forEach(row => {
    const ck = W + '|' + row.key; renderHero.cache = renderHero.cache || {};
    let nodes = renderHero.cache[ck];
    if (!nodes) {
      nodes = D.scan.map(s => ({s, x: x(s[row.key]), y: row.y, tx: x(s[row.key])}));
      const sim = d3.forceSimulation(nodes).force('x', d3.forceX(d => d.tx).strength(1)).force('y', d3.forceY(row.y).strength(0.06))
        .force('c', d3.forceCollide(r + 0.5)).stop();
      for (let i = 0; i < 220; i++) sim.tick();
      renderHero.cache[ck] = nodes;
    }
    nodes.forEach(n => (pos[n.s.code] = pos[n.s.code] || {}, pos[n.s.code][row.key] = n));
    svg.append('text').attr('class', 'lbl').attr('x', m.l).attr('y', row.y - 66).style('font-weight', 700).text(row.name);
    const med = d3.median(D.scan, d => d[row.key]);
    svg.append('line').attr('x1', x(med)).attr('x2', x(med)).attr('y1', row.y - 44).attr('y2', row.y + 48).attr('stroke', 'var(--ink)').attr('stroke-width', 2);
    svg.append('text').attr('class', 'lbl').attr('x', x(med) + 5).attr('y', row.y + 60).style('font-weight', 700).text('median ' + sgn(med));
    svg.append('g').selectAll('circle').data(nodes).join('circle')
      .attr('cx', d => d.x).attr('cy', d => d.y).attr('r', d => cur.has(d.s.code) ? r + 1 : r)
      .attr('fill', d => d.s.code === sel ? 'var(--ink)' : cur.has(d.s.code) ? 'var(--panel)' : 'var(--ink2)')
      .attr('fill-opacity', d => cur.has(d.s.code) ? 1 : 0.45)
      .attr('stroke', d => cur.has(d.s.code) ? 'var(--ink)' : 'none').attr('stroke-width', 1.3)
      .style('cursor', d => cur.has(d.s.code) ? 'pointer' : 'default')
      .on('mousemove', (ev, d) => showTip(ev, `<b>${esc(d.s.title)}</b><br><span class="k">Metros</span> ${d.s.n}<br><span class="k">ρ pay vs. concentration</span> ${sgn(d.s.rLQ)}<br><span class="k">ρ pay vs. metro wage level</span> ${sgn(d.s.rMetro)}<br><span class="k">ρ relative pay vs. concentration</span> ${sgn(d.s.rAdj)}` + (cur.has(d.s.code) ? '<br><i>Click to select</i>' : '')))
      .on('mouseleave', hideTip).on('click', (ev, d) => cur.has(d.s.code) && setOcc(d.s.code));
  });
  const p = pos[sel];
  if (p) {
    svg.append('line').attr('x1', p.rLQ.x).attr('y1', p.rLQ.y).attr('x2', p.rMetro.x).attr('y2', p.rMetro.y).attr('stroke', 'var(--ink)').attr('stroke-dasharray', '2 2');
    [p.rLQ, p.rMetro].forEach(n => svg.append('circle').attr('cx', n.x).attr('cy', n.y).attr('r', r + 3).attr('fill', 'var(--ink)').attr('stroke', 'var(--panel)').attr('stroke-width', 2).style('pointer-events', 'none'));
    const o = OCC[sel], s = p.rLQ.s;
    [p.rLQ, p.rMetro].forEach(n => {
      const label = svg.append('text').attr('class', 'lbl').attr('y', n.y - 9)
        .style('font-weight', 700).style('paint-order', 'stroke')
        .style('stroke', 'var(--panel)').style('stroke-width', 4).text(o.label);
      const width = label.node().getComputedTextLength();
      const xLabel = n.x + 9 + width <= W - 8 ? n.x + 9 : Math.max(8, n.x - 9 - width);
      label.attr('x', Math.max(8, Math.min(xLabel, W - width - 8)));
    });
    document.getElementById('heroNote').textContent = `${o.label}: ρ = ${sgn(s.rLQ)} with concentration, ${sgn(s.rMetro)} with the metro’s wage level, and ${sgn(s.rAdj)} once pay is measured relative to local pay (${s.n} metros).`;
  }
}

// ---------- 1. Ranked bars ----------
function renderBars() {
  const o = OCC[state.occ], all = rowsFor(state.occ).sort((a, b) => b.med - a.med), n = all.length;
  document.getElementById('barTitle').textContent = `${o.label}: median annual wage by metro`;
  document.getElementById('barSub').textContent = `${n} metros with published estimates · ${filterText()} · U.S. median wage ${fmt$(o.natMed)}`;
  if (!n) { document.getElementById('barLive').textContent = 'No published estimates match these filters. Try a wider region or metro size.'; svgIn('bars', 60)[0].append('text').attr('class', 'lbl2').attr('x', 10).attr('y', 30).text('No metros match these filters.'); return; }
  all.forEach((r, i) => r.rank = i + 1);
  const narrow = document.getElementById('bars').clientWidth < 560, labW = narrow ? 112 : 168;
  const showAll = state.bars === 'all', compact = showAll && n > 60;
  let list;
  if (!showAll && n > 24) {
    const pin = all.find(r => r.id === state.pin);
    if (pin && pin.rank > 12 && pin.rank <= n - 12) list = all.slice(0, 12).concat([{gap: pin.rank - 13}, pin, {gap: n - 12 - pin.rank}], all.slice(-12));
    else list = all.slice(0, 12).concat([{gap: n - 24}], all.slice(-12));
  } else list = all.slice();
  const rh = compact ? Math.max(2, Math.min(14, 560 / n)) : showAll ? 20 : 22, top = 8, H = top + list.length * rh + 30;
  const [svg, W] = svgIn('bars', H), x = d3.scaleLinear([0, Math.max(d3.max(all, d => d.med), o.natMed) * 1.05], [labW, W - (compact ? 10 : 64)]);
  svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 7).tickFormat(fmtK).tickSize(-(H - 26 - top)));
  const g = svg.append('g');
  list.forEach((r, i) => {
    const y = top + i * rh;
    if (r.gap !== undefined) { g.append('text').attr('class', 'lbl2').attr('x', labW).attr('y', y + rh * .68).text(r.gap > 0 ? `· · · ${r.gap} more metro${r.gap > 1 ? 's' : ''} · · ·` : ''); return; }
    const bar = g.append('rect').datum(r).attr('x', x(0)).attr('y', y + (compact ? 0 : 3)).attr('height', compact ? Math.max(1, rh - (rh > 3 ? 1 : 0)) : rh - 6)
      .attr('width', 0).attr('rx', compact ? 0 : 2).attr('fill', r.A ? 'var(--a)' : 'var(--b)').attr('class', 'mk');
    bar.transition().duration(500).attr('width', x(r.med) - x(0));
    bindMetro(bar);
    if (!compact) {
      g.append('text').attr('class', 'lbl').attr('x', labW - 6).attr('y', y + rh * .68).attr('text-anchor', 'end').text((narrow ? '' : r.rank + '. ') + (narrow && r.m.short.length > 16 ? r.m.short.slice(0, 15) + '…' : r.m.short)).style('font-weight', r.id === state.pin ? 700 : 400);
      g.append('text').attr('class', 'lbl2').attr('x', x(r.med) + 5).attr('y', y + rh * .68).text(fmtK(r.med));
    }
  });
  if (compact) g.append('text').attr('class', 'lbl2').attr('x', labW - 6).attr('y', top + 10).attr('text-anchor', 'end').text('highest').clone().attr('y', top + n * rh).text('lowest');
  svg.append('line').attr('class', 'ref').attr('x1', x(o.natMed)).attr('x2', x(o.natMed)).attr('y1', top - 4).attr('y2', H - 26);
  svg.append('text').attr('class', 'lbl').attr('x', x(o.natMed) + 4).attr('y', H - 30).text('U.S. median ' + fmtK(o.natMed));
  // narrative
  const hi = all[0], lo = all[n - 1], q = Math.ceil(n / 4), shareA = d3.mean(all, d => d.A), topA = d3.mean(all.slice(0, q), d => d.A);
  const p10 = d3.quantile(all.map(d => d.med).reverse(), .1), p90 = d3.quantile(all.map(d => d.med), .9);
  let t = (compact ? `Metro names appear when 60 or fewer metros are in view (now ${n}). Narrow the region or metro size, or hover a bar. ` : '') + `<b>${esc(o.label)}</b> (${filterText()}): the highest median is ${esc(hi.m.short)} at ${fmt$(hi.med)}, which is ${(hi.med / lo.med).toFixed(1)} times ${esc(lo.m.short)} at ${fmt$(lo.med)}. ` +
    `The middle 80% of metros span ${fmt$(p10)}–${fmt$(p90)}. ${pct(shareA)} of metros are concentrated (LQ ≥ ${state.cut}), but they make up <b>${pct(topA)}</b> of the top-paying quarter.`;
  const pin = all.find(r => r.id === state.pin);
  if (pin) t += ` <b>${esc(pin.m.short)}</b> ranks ${pin.rank} of ${n} at ${fmt$(pin.med)} (LQ ${pin.lq.toFixed(2)}).`;
  else if (state.pin) t += ` ${esc(M.get(state.pin).short)} is not shown for this occupation under the current filters.`;
  document.getElementById('barLive').innerHTML = t;
}

// ---------- 2. Map ----------
function renderMap() {
  const o = OCC[state.occ], rows = rowsFor(state.occ).filter(r => r.m.xy);
  const zoomed = state.region !== 'All regions';
  document.getElementById('mapTitle').textContent = `${o.label}: concentration by metro` + (zoomed ? ` · ${state.region}` : '');
  const el = document.getElementById('map'), W0 = el.clientWidth || 800, H = Math.round(Math.min(W0 * .62, 640));
  const [svg, W] = svgIn('map', H), states = topojson.feature(US, US.objects.states);
  const inRegion = f => !zoomed || REGION_OF[STATE_ABBR[f.properties.name]] === state.region;
  const focus = {type: 'FeatureCollection', features: states.features.filter(f => inRegion(f) && !(zoomed && ['Alaska', 'Hawaii'].includes(f.properties.name)))};
  const proj = d3.geoAlbersUsa().fitExtent([[12, 12], [W - 12, H - 12]], focus.features.length ? focus : states), path = d3.geoPath(proj);
  svg.append('g').selectAll('path').data(states.features).join('path').attr('d', path)
    .attr('fill', d => inRegion(d) ? 'var(--panel)' : 'var(--grid)').attr('stroke', d => inRegion(d) ? 'var(--ink2)' : 'var(--rule)').attr('stroke-width', d => inRegion(d) ? .7 : .5);
  const maxEmp = d3.max(rowsFor(state.occ, false), d => d.emp) || 1, rs = d3.scaleSqrt([0, maxEmp], [0, Math.max(14, W / 38)]);
  rows.forEach(r => { const p = proj(r.m.xy); r.px = p ? p[0] : null; r.py = p ? p[1] : null; });
  const pts = rows.filter(r => r.px != null).sort((a, b) => b.emp - a.emp);
  bindMetro(svg.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'mk')
    .attr('cx', d => d.px).attr('cy', d => d.py).attr('r', d => Math.max(2.5, rs(d.emp)))
    .attr('fill', d => lqColor(d.lq)).attr('fill-opacity', 1).attr('stroke', 'var(--ink)').attr('stroke-opacity', .55).attr('stroke-width', .7));
  const placedLabels = [], top = pts.slice().sort((a, b) => b.lq - a.lq).filter(r => { if (placedLabels.some(([px, py]) => Math.abs(px - r.px) < 90 && Math.abs(py - r.py) < 16)) return false; placedLabels.push([r.px, r.py]); return true; }).slice(0, zoomed ? 5 : 3);
  top.forEach(r => {
    if (r.px == null) return;
    const t = svg.append('text').attr('class', 'lbl').attr('y', r.py + 4).style('font-weight', 700).style('paint-order', 'stroke').style('stroke', 'var(--panel)').style('stroke-width', 3).text(r.m.short.split(',')[0]);
    const w = t.node().getComputedTextLength(), rad = Math.max(2.5, rs(r.emp));
    t.attr('x', r.px + rad + 4 + w <= W - 4 ? r.px + rad + 4 : r.px - rad - 4 - w);
  });
  const A = pts.filter(r => r.A), byReg = d3.rollups(A, v => v.length, d => d.m.region).sort((a, b) => b[1] - a[1]);
  document.getElementById('mapLive').innerHTML = pts.length ? (zoomed ? `The map is zoomed to the ${state.region}${state.region === 'West' ? '; Alaska and Hawaii metros appear in the other charts' : ''}. ` : '') + `In ${filterText()}, ${A.length} of ${pts.length} mapped metros have LQ ≥ ${state.cut} for ${esc(o.label.toLowerCase())}` +
    (!zoomed && byReg.length ? ` (${byReg.map(([k, v]) => `${esc(k)} ${v}`).join(', ')})` : '') + `. The most concentrated labeled metros are ${top.map(r => `${esc(r.m.short)} (${r.lq.toFixed(2)})`).join(', ')}.` : 'No metros match these filters.';
}

// ---------- 3. Scatter ----------
function renderScatter() {
  const o = OCC[state.occ], rows = rowsFor(state.occ), narrow = document.getElementById('sc').clientWidth < 560;
  const H = narrow ? 380 : 470, [svg, W] = svgIn('sc', H), m = {l: narrow ? 46 : 62, r: 16, t: 14, b: 42};
  document.getElementById('scTitle').textContent = `${o.label}: concentration vs. ${measureName()}`;
  if (rows.length < 3) { document.getElementById('scSub').textContent = 'Too few metros under these filters.'; document.getElementById('scLive').textContent = ''; return; }
  const rho = spearman(rows.map(d => d.lq), rows.map(d => d.val));
  document.getElementById('scSub').textContent = `${rows.length} metros · ${filterText()} · Spearman ρ = ${sgn(rho)}`;
  const positive = rows.filter(d => d.lq > 0), xs = positive.length ? d3.extent(positive, d => d.lq) : [.1, 2], x = d3.scaleLog([Math.min(xs[0], .5, state.cut) * .9, Math.max(xs[1], 2, state.cut) * 1.1], [m.l, W - m.r]);
  const plotLq = d => x(d.lq > 0 ? d.lq : x.domain()[0]);
  const ye = d3.extent(rows, d => d.val).concat(refVal(o)), pad = (d3.max(ye) - d3.min(ye)) * .06, y = d3.scaleLinear([d3.min(ye) - pad, d3.max(ye) + pad], [H - m.b, m.t]);
  svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([.1, .25, .5, 1, 2, 4, 8, 16, 32].filter(v => v >= x.domain()[0] && v <= x.domain()[1])).tickFormat(d3.format('~g')).tickSize(-(H - m.t - m.b)));
  svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(state.measure === 'usd' ? fmtK : d => d.toFixed(1) + '×').tickSize(-(W - m.l - m.r)));
  svg.append('text').attr('class', 'lbl2').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text('Location quotient (log scale) → more concentrated');
  svg.append('text').attr('class', 'lbl2').attr('x', m.l + 4).attr('y', m.t + 10).text(state.measure === 'usd' ? '↑ median annual wage' : '↑ relative pay (occupation median ÷ metro median for all jobs)');
  const cx = x(state.cut), cy = y(refVal(o));
  svg.append('rect').attr('x', cx).attr('y', m.t).attr('width', W - m.r - cx).attr('height', Math.max(0, cy - m.t)).attr('fill', 'var(--a-soft)');
  svg.append('line').attr('class', 'ref').attr('x1', cx).attr('x2', cx).attr('y1', m.t).attr('y2', H - m.b);
  svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', cy).attr('y2', cy);
  const ql = (tx, ty, anchor, s) => svg.append('text').attr('class', 'lbl2').attr('x', tx).attr('y', ty).attr('text-anchor', anchor).style('font-weight', 700).text(s);
  if (!narrow) {
  ql(m.l + 6, m.t + 28, 'start', 'Not concentrated · above ' + refLabel());
  ql(cx + 6, m.t + 14, 'start', 'Concentrated · above ' + refLabel());
  ql(W - m.r - 6, H - m.b - 8, 'end', 'Concentrated · below ' + refLabel());
  ql(m.l + 6, H - m.b - 8, 'start', 'Not concentrated · below ' + refLabel()); }
  const rs = d3.scaleSqrt([0, d3.max(rows, d => d.emp)], [2.5, narrow ? 16 : 24]);
  const dots = svg.append('g').selectAll('circle').data(rows.slice().sort((a, b) => b.emp - a.emp)).join('circle').attr('class', 'mk')
    .attr('cx', d => plotLq(d)).attr('r', d => rs(d.emp)).attr('fill', d => d.A ? 'var(--a)' : 'var(--b)').attr('fill-opacity', .62).attr('stroke', 'var(--panel)').attr('stroke-width', 1);
  const prevY = renderScatter.prev || {};
  dots.attr('cy', d => prevY[d.id] ?? y(d.val)).transition().duration(700).attr('cy', d => y(d.val));
  renderScatter.prev = Object.fromEntries(rows.map(d => [d.id, y(d.val)])); renderScatter.prevOcc = state.occ;
  bindMetro(dots);
  const lab = rows.slice().sort((a, b) => b.val - a.val).slice(0, narrow ? 2 : 4).concat(rows.filter(d => d.id === state.pin));
  const placed = [];
  lab.filter(d => { const px = plotLq(d), py = y(d.val); if (placed.some(([a, b]) => Math.abs(a - px) < 80 && Math.abs(b - py) < 15)) return false; placed.push([px, py]); return true; })
    .forEach(d => svg.append('text').attr('class', 'lbl').attr('text-anchor', plotLq(d) > W - 90 ? 'end' : 'start').attr('x', plotLq(d) > W - 90 ? plotLq(d) - rs(d.emp) - 3 : plotLq(d) + rs(d.emp) + 3).attr('y', y(d.val) + 4).style('paint-order', 'stroke').style('stroke', 'var(--panel)').style('stroke-width', 3).text(d.m.short.split(',')[0]));
  const qA = rows.filter(d => d.A), up = qA.filter(d => d.val > refVal(o)).length, qB = rows.filter(d => !d.A), upB = qB.filter(d => d.val > refVal(o)).length;
  const s = D.scan.find(z => z.code === state.occ);
  document.getElementById('scLive').innerHTML = (positive.length < rows.length ? 'Zero LQ values appear at the left edge of the log axis. ' : '') + `Measured as ${measureName()}, ρ = <b>${sgn(rho)}</b>. ` +
    `${up} of ${qA.length} concentrated metros (${qA.length ? pct(up / qA.length) : '—'}) sit above the ${refLabel()} line, compared with ${upB} of ${qB.length} (${qB.length ? pct(upB / qB.length) : '—'}) elsewhere.` +
    (s && state.region === 'All regions' && state.size === 'all' ? ` For comparison, nationwide across all ${s.n} metros the correlation is ${sgn(s.rLQ)} in dollars and ${sgn(s.rAdj)} in relative pay.` : '');
}

// ---------- 4. A/B comparison ----------
function bootDiff(a, b, iters = 2000) {
  const rnd = d3.randomLcg(42), ia = d3.randomInt.source(rnd)(a.length), ib = d3.randomInt.source(rnd)(b.length), out = new Float64Array(iters);
  const sa = new Float64Array(a.length), sb = new Float64Array(b.length);
  for (let k = 0; k < iters; k++) { for (let i = 0; i < a.length; i++) sa[i] = a[ia()]; for (let i = 0; i < b.length; i++) sb[i] = b[ib()]; out[k] = d3.median(sa) - d3.median(sb); }
  out.sort(); return [d3.quantileSorted(out, .025), d3.quantileSorted(out, .975)];
}
function renderAB() {
  const o = OCC[state.occ], rows = rowsFor(state.occ), A = rows.filter(d => d.A), B = rows.filter(d => !d.A);
  const narrow = document.getElementById('abChart').clientWidth < 560, labW = narrow ? 0 : 150;
  document.getElementById('abTitle').textContent = `${o.label}: concentrated vs. not concentrated metros, ${measureName()}`;
  const rowH = narrow ? 150 : 130, H = 2 * rowH + 44 + (narrow ? 10 : 0), [svg, W] = svgIn('abChart', H);
  const vals = rows.map(d => d.val).concat(refVal(o)), x = d3.scaleLinear(d3.extent(vals), [labW + 12, W - 38]).nice();
  svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(0,${H - 28})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickFormat(state.measure === 'usd' ? fmtK : d => d.toFixed(1) + '×').tickSize(-(H - 36)));
  const groups = [{k: 'A', rows: A, c: 'var(--a)', soft: 'var(--a-soft)', name: 'Concentrated', crit: `LQ ≥ ${state.cut}`, y: 8 + rowH / 2}, {k: 'B', rows: B, c: 'var(--b)', soft: 'var(--b-soft)', name: 'Not concentrated', crit: `LQ < ${state.cut}`, y: 8 + rowH * 1.5}];
  groups.forEach(g => {
    const yc = g.y + (narrow ? 14 : 0);
    if (narrow) svg.append('text').attr('class', 'lbl').attr('x', 12).attr('y', g.y - rowH / 2 + 2).style('font-weight', 700).style('paint-order', 'stroke').style('stroke', 'var(--panel)').style('stroke-width', 4).text(`${g.name} (${g.crit}) · n = ${g.rows.length}`);
    else { svg.append('text').attr('class', 'lbl').attr('x', 0).attr('y', g.y - 4).style('font-weight', 700).text(g.name);
      svg.append('text').attr('class', 'lbl2').attr('x', 0).attr('y', g.y + 13).text(`${g.crit} · n = ${g.rows.length}`); }
    if (!g.rows.length) return;
    const v = g.rows.map(d => d.val).sort(d3.ascending), q1 = d3.quantileSorted(v, .25), q2 = d3.quantileSorted(v, .5), q3 = d3.quantileSorted(v, .75);
    svg.append('rect').attr('x', x(q1)).attr('width', Math.max(1, x(q3) - x(q1))).attr('y', yc - rowH * .36).attr('height', rowH * .72).attr('fill', g.soft).attr('stroke', g.c).attr('rx', 3);
    const rr = g.rows.length > 200 ? 2.6 : 3.4, nodes = g.rows.map(d => Object.assign(d, {x: x(d.val), y: yc, tx: x(d.val)}));
    const sim = d3.forceSimulation(nodes).force('x', d3.forceX(d => d.tx).strength(1)).force('y', d3.forceY(yc).strength(.08)).force('c', d3.forceCollide(rr + .4)).stop();
    for (let i = 0; i < 160; i++) sim.tick();
    nodes.forEach(n => n.y = Math.max(yc - rowH * .44, Math.min(yc + rowH * .44, n.y)));
    bindMetro(svg.append('g').selectAll('circle').data(nodes).join('circle').attr('class', 'mk').attr('cx', d => d.x).attr('cy', d => d.y).attr('r', rr).attr('fill', g.c).attr('fill-opacity', .75));
    svg.append('line').attr('x1', x(q2)).attr('x2', x(q2)).attr('y1', yc - rowH * .42).attr('y2', yc + rowH * .42).attr('stroke', 'var(--ink)').attr('stroke-width', 3);
    const medLabel = svg.append('text').attr('class', 'lbl').attr('y', yc - rowH * .36 - 5).style('font-weight', 700).style('paint-order', 'stroke').style('stroke', 'var(--panel)').style('stroke-width', 3).text('median ' + fmtVal(q2));
    const medWidth = medLabel.node().getComputedTextLength();
    medLabel.attr('x', Math.max(4, Math.min(x(q2) + 5, W - medWidth - 6)));
    g.med = q2;
  });
  svg.append('line').attr('class', 'ref').attr('x1', x(refVal(o))).attr('x2', x(refVal(o))).attr('y1', 4).attr('y2', H - 28);
  svg.append('text').attr('class', 'lbl2').attr('x', x(refVal(o)) + 4).attr('y', H - 32).text(refLabel());
  const live = document.getElementById('abLive');
  if (A.length < 3 || B.length < 3) { live.innerHTML = `One group has fewer than 3 metros under these filters (concentrated: ${A.length}, not concentrated: ${B.length}), too few to compare. Try a lower concentration cutoff or wider filters.`; return; }
  const diff = groups[0].med - groups[1].med, [lo, hi] = bootDiff(A.map(d => d.val), B.map(d => d.val));
  const f = v => state.measure === 'usd' ? (v < 0 ? '−' : '+') + fmt$(Math.abs(v)) : sgn(v) + '×';
  const verdict = lo > 0 ? `<b>Concentrated metros have a higher median</b>, and the interval excludes zero.` : hi < 0 ? `<b>Concentrated metros have a lower median</b>, and the interval excludes zero.` : `<b>The interval includes zero</b>, so the estimated difference is inconclusive.`;
  live.innerHTML = `${state.measure === 'usd' ? 'Median wage' : 'Median relative pay'}: <span class="a">concentrated ${fmtVal(groups[0].med)}</span> vs. <span class="b">not concentrated ${fmtVal(groups[1].med)}</span>. Difference ${f(diff)} (95% bootstrap CI ${f(lo)} to ${f(hi)}). ${verdict}` +
    (state.measure === 'usd' ? ' Now switch the pay measure to “Relative pay” and see whether the gap holds.' : '');
}

// ---------- 5. Event likelihood dumbbell ----------
function eventHit(r) { return state.event === 'nat' ? r.med > r.o.natMed : r.rel > r.o.natRatio; }
function renderOdds() {
  const res = D.occs.map(o => { const rows = rowsFor(o.code), A = rows.filter(d => d.A), B = rows.filter(d => !d.A);
    const kA = A.filter(eventHit).length, kB = B.filter(eventHit).length;
    return {o, nA: A.length, nB: B.length, kA, kB, a: wilson(kA, A.length), b: wilson(kB, B.length)}; })
    .map(d => (d.gap = (isNaN(d.a[0]) || isNaN(d.b[0])) ? -9 : d.a[0] - d.b[0], d)).sort((p, q) => q.gap - p.gap);
  document.getElementById('odTitle').textContent = `Share of metros ${state.event === 'nat' ? 'above the U.S. median wage' : 'above U.S. relative pay'}, by occupation`;
  const narrow = document.getElementById('odChart').clientWidth < 560, labW = narrow ? 128 : 265, rh = 26, H = res.length * rh + 40;
  const [svg, W] = svgIn('odChart', H), x = d3.scaleLinear([0, 1], [labW, W - (narrow ? 12 : 115)]);
  svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.format('.0%')).tickSize(-(H - 30)));
  const g = svg.append('g').selectAll('g').data(res).join('g').attr('transform', (d, i) => `translate(0,${4 + i * rh})`).style('cursor', 'pointer')
    .on('click', (ev, d) => setOcc(d.o.code))
    .on('mousemove', (ev, d) => showTip(ev, `<b>${esc(d.o.label)}</b><br><span style="color:var(--a)">Concentrated</span> ${d.kA} of ${d.nA} metros (${d.nA ? pct(d.a[0]) : '—'}), CI ${d.nA ? pct(d.a[1]) + '–' + pct(d.a[2]) : '—'}<br><span style="color:var(--b)">Not concentrated</span> ${d.kB} of ${d.nB} metros (${d.nB ? pct(d.b[0]) : '—'}), CI ${d.nB ? pct(d.b[1]) + '–' + pct(d.b[2]) : '—'}<br><span class="k">Gap</span> ${d.gap > -9 ? (d.gap >= 0 ? '+' : '−') + Math.abs(Math.round(d.gap * 100)) + ' pts' : 'n/a'}`))
    .on('mouseleave', hideTip);
  g.append('rect').attr('x', 0).attr('width', W).attr('height', rh).attr('fill', d => d.o.code === state.occ ? 'var(--grid)' : 'transparent');
  g.append('text').attr('class', 'lbl').attr('x', labW - 8).attr('y', rh * .64).attr('text-anchor', 'end').style('font-weight', d => d.o.code === state.occ ? 700 : 400)
    .text(d => narrow && d.o.label.length > 18 ? d.o.label.slice(0, 17) + '…' : d.o.label);
  const ok = d => !isNaN(d.a[0]) && !isNaN(d.b[0]);
  g.filter(ok).append('line').attr('x1', d => x(d.a[0])).attr('x2', d => x(d.b[0])).attr('y1', rh / 2).attr('y2', rh / 2).attr('stroke', 'var(--ink2)').attr('stroke-width', 2);
  [['a', 'var(--a)', -4], ['b', 'var(--b)', 4]].forEach(([k, c, dy]) => {
    const gg = g.filter(d => !isNaN(d[k][0]));
    gg.append('line').attr('x1', d => x(d[k][1])).attr('x2', d => x(d[k][2])).attr('y1', rh / 2 + dy).attr('y2', rh / 2 + dy).attr('stroke', c).attr('stroke-opacity', .55).attr('stroke-width', 1.5);
    gg.append('circle').attr('cx', d => x(d[k][0])).attr('cy', rh / 2).attr('r', 6).attr('fill', c).attr('stroke', 'var(--panel)').attr('stroke-width', 1.5);
  });
  if (!narrow) g.filter(ok).append('text').attr('class', 'lbl2').attr('x', W - 4).attr('y', rh * .64).attr('text-anchor', 'end').text(d => (d.gap >= 0 ? '+' : '−') + Math.abs(Math.round(d.gap * 100)) + ' pts');
  g.filter(d => !ok(d)).append('text').attr('class', 'lbl2').attr('x', W - 4).attr('y', rh * .64).attr('text-anchor', 'end').style('paint-order', 'stroke').style('stroke', 'var(--panel)').style('stroke-width', 4).text(narrow ? 'n/a' : 'Insufficient data');
  const v = res.filter(ok), win = v.filter(d => d.gap > 0).length, sig = v.filter(d => d.a[1] > d.b[2] || d.b[1] > d.a[2]).length, mg = d3.mean(v, d => d.gap) || 0, s = res.find(d => d.o.code === state.occ);
  if (!v.length) { document.getElementById('odLive').textContent = 'No occupations have both groups represented under these filters. Try a wider filter or lower concentration cutoff.'; return; }
  document.getElementById('odLive').innerHTML = `With the split at LQ ≥ ${state.cut} (${filterText()}), concentrated metros are more likely to be above the benchmark for <b>${win} of ${v.length}</b> occupations. The average gap is ${mg >= 0 ? '+' : '−'}${Math.abs(mg * 100).toFixed(1)} points, and in ${sig} of them the two intervals don't overlap. ` +
    (s && ok(s) ? `${esc(s.o.label)}: <span class="a">${pct(s.a[0])}</span> of ${s.nA} concentrated metros vs. <span class="b">${pct(s.b[0])}</span> of ${s.nB} not concentrated metros.` : 'The selected career does not have both groups represented under these filters.') +
    (state.event === 'nat' ? ' Switch the benchmark to “Above U.S. relative pay” to account for local wage levels.' : '');
}

// ---------- 6. Heatmap ----------
function renderHeat() {
  const el = document.getElementById('heat'), narrow = el.clientWidth < 700;
  const metros = D.metros.filter(passFilter).sort((a, b) => b.emp - a.emp).slice(0, 25).sort((a, b) => b.med - a.med);
  document.getElementById('heatTitle').textContent = `Location quotient: ${metros.length} largest metros in view × ${D.occs.length} occupations`;
  const lookup = renderHeat.lookup || (renderHeat.lookup = new Map(D.occs.flatMap(o => D.rows[o.code].map(r => [o.code + '|' + r[0], r]))));
  const labW = narrow ? 110 : 190, top = 150, W0 = Math.max(el.clientWidth || 800, 740), cw = (W0 - labW - 70) / D.occs.length, ch = 22, H = top + metros.length * ch + 26;
  el.style.overflowX = 'auto';
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W0} ${H}`).attr('height', H).style('width', W0 + 'px').style('max-width', 'none');
  svg.selectAll('*').remove();
  if (!metros.length) { svg.append('text').attr('class', 'lbl2').attr('x', 12).attr('y', 28).text('No metros match these filters.'); return; }
  const defs = svg.append('defs').append('pattern').attr('id', 'hatch').attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
  defs.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 5).attr('stroke', 'var(--rule)').attr('stroke-width', 2);
  const colX = i => labW + i * cw;
  D.occs.forEach((o, i) => {
    svg.append('text').attr('class', 'lbl').attr('transform', `translate(${colX(i) + cw / 2 + 4},${top - 6}) rotate(-55)`).style('font-weight', o.code === state.occ ? 700 : 400).style('cursor', 'pointer')
      .text(o.label.length > 24 ? o.label.slice(0, 23) + '…' : o.label).attr('data-col', o.code).on('click', () => setOcc(o.code)).append('title').text(o.label);
  });
  metros.forEach((m, j) => {
    svg.append('text').attr('class', 'lbl').attr('x', labW - 6).attr('y', top + j * ch + ch * .68).attr('text-anchor', 'end').attr('data-row', m.id).text(m.short);
    svg.append('text').attr('class', 'lbl2').attr('x', W0 - 64).attr('y', top + j * ch + ch * .68).text(fmtK(m.med));
  });
  svg.append('text').attr('class', 'lbl2').attr('x', W0 - 4).attr('y', top + metros.length * ch + 18).attr('text-anchor', 'end').text('↑ metro all-jobs median');
  const cells = [];
  metros.forEach((m, j) => D.occs.forEach((o, i) => { const r = lookup.get(o.code + '|' + m.id); cells.push({m, o, i, j, lq: r ? r[2] : null, med: r ? r[3] : null}); }));
  svg.append('g').selectAll('rect').data(cells).join('rect').attr('x', d => colX(d.i) + 1).attr('y', d => top + d.j * ch + 1).attr('width', cw - 2).attr('height', ch - 2).attr('rx', 2)
    .attr('fill', d => d.lq == null ? 'url(#hatch)' : lqColor(d.lq)).style('cursor', 'pointer')
    .on('mousemove', (ev, d) => { svg.selectAll('[data-col]').style('text-decoration', t => null).filter(function () { return this.dataset.col === d.o.code; }).style('text-decoration', 'underline');
      svg.selectAll('[data-row]').style('font-weight', 400).filter(function () { return this.dataset.row === d.m.id; }).style('font-weight', 700);
      showTip(ev, `<b>${esc(d.m.short)}</b> · ${esc(d.o.label)}<br><span class="k">LQ</span> ${d.lq == null ? 'not reported' : d.lq.toFixed(2)}<br><span class="k">Median wage</span> ${d.med == null ? 'not reported' : fmt$(d.med)}<br><i>Click to load this occupation</i>`); })
    .on('mouseleave', () => { hideTip(); svg.selectAll('[data-col]').style('text-decoration', null); svg.selectAll('[data-row]').style('font-weight', 400); })
    .on('click', (ev, d) => setOcc(d.o.code));
  const si = D.occs.findIndex(o => o.code === state.occ);
  svg.append('rect').attr('x', colX(si)).attr('y', top).attr('width', cw).attr('height', metros.length * ch).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 2).style('pointer-events', 'none');
}

// ---------- methods table ----------
function renderScanTable() {
  const rows = [['Pay vs. concentration (LQ)', 'rLQ'], ['Pay vs. metro all-jobs wage level', 'rMetro'], ['Relative pay vs. concentration', 'rAdj']];
  document.getElementById('scanTable').innerHTML = rows.map(([n, k]) => { const v = D.scan.map(d => d[k]).sort(d3.ascending);
    return `<tr><td>${n}</td><td class="n">${sgn(d3.quantileSorted(v, .5))}</td><td class="n">${sgn(d3.quantileSorted(v, .25))} to ${sgn(d3.quantileSorted(v, .75))}</td></tr>`; }).join('');
}

// ---------- wiring ----------
function renderAll() {
  if (state.pin && !passFilter(M.get(state.pin))) {
    state.pin = null;
    document.getElementById('metroFind').value = '';
    document.getElementById('metroFind').setCustomValidity('');
  }
  state.hover = null;
  hideTip();
  const notice = document.getElementById('filterNotice');
  notice.textContent = `Current view: ${OCC[state.occ].label} · ${filterText()} · concentration cutoff LQ ≥ ${state.cut}. The overview and written examples use nationwide data; the charts below follow your filters. Hover over marks for details, or click to link views.`;
  document.querySelectorAll('[data-career]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.career.toLowerCase() === OCC[state.occ].label.toLowerCase())));
  document.querySelectorAll('[data-cut-label]').forEach(el => { el.textContent = el.dataset.cutLabel === 'a' ? `Concentrated (LQ ≥ ${state.cut})` : `Not concentrated (LQ < ${state.cut})`; });
  document.querySelectorAll('[data-ref-label]').forEach(el => { el.textContent = refLabel(); });
  renderHero(); renderBars(); renderMap(); renderScatter(); renderAB(); renderOdds(); renderHeat(); highlight(); }
function setOcc(code) { state.occ = code; document.getElementById('occSel').value = code; renderScatter.prev = null; renderAll(); }
function syncSeg(attr, val) { document.querySelectorAll(`[data-${attr}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === String(val)))); }

(window.ARTICLE_DATA && window.US_STATES ? Promise.resolve([window.ARTICLE_DATA, window.US_STATES]) : Promise.all([d3.json('data/article_data.json'), d3.json('data/states-10m.json')])).then(([data, us]) => {
  D = data; US = us; M = new Map(D.metros.map(m => [m.id, m])); D.occs.forEach(o => OCC[o.code] = o);
  readColors();
  const sel = document.getElementById('occSel');
  d3.groups(D.occs, d => d.family).forEach(([fam, os]) => { const og = document.createElement('optgroup'); og.label = fam;
    os.slice().sort((a, b) => a.label.localeCompare(b.label)).forEach(o => og.appendChild(new Option(o.label, o.code))); sel.appendChild(og); });
  sel.value = state.occ; sel.onchange = () => setOcc(sel.value);
  document.getElementById('regSel').onchange = e => { state.region = e.target.value; renderAll(); };
  document.getElementById('sizeSel').onchange = e => { state.size = e.target.value; renderAll(); };
  const dl = document.getElementById('metroList'); D.metros.slice().sort((a, b) => a.short.localeCompare(b.short)).forEach(m => dl.appendChild(new Option(m.name, m.short)));
  const find = document.getElementById('metroFind');
  find.oninput = () => { find.setCustomValidity(''); const q = find.value.trim().toLowerCase(); const m = q && D.metros.find(m => m.short.toLowerCase() === q || m.name.toLowerCase() === q);
    if (m && passFilter(m)) { find.setCustomValidity(''); state.pin = m.id; renderAll(); } else if (m) { state.pin = null; find.setCustomValidity('This metro is outside the current region or size filters.'); find.reportValidity(); renderAll(); } else if (!q && state.pin) { state.pin = null; renderAll(); } };
  document.querySelectorAll('[data-measure]').forEach(b => b.onclick = () => { state.measure = b.dataset.measure; syncSeg('measure', state.measure); document.querySelectorAll('[data-ref-label]').forEach(el => { el.textContent = refLabel(); }); renderScatter(); renderAB(); highlight(); });
  document.getElementById('cutSel').onchange = e => { state.cut = +e.target.value; renderAll(); };
  document.querySelectorAll('[data-event]').forEach(b => b.onclick = () => { state.event = b.dataset.event; syncSeg('event', state.event); renderOdds(); });
  document.querySelectorAll('[data-bars]').forEach(b => b.onclick = () => { state.bars = b.dataset.bars; syncSeg('bars', state.bars); renderBars(); highlight(); });
  document.getElementById('resetFilters').onclick = () => {
    Object.assign(state, {occ: '15-2051', region: 'All regions', size: 'all', measure: 'usd', cut: 1, event: 'nat', bars: 'ends', pin: null, hover: null});
    sel.value = state.occ;
    document.getElementById('regSel').value = state.region;
    document.getElementById('sizeSel').value = state.size;
    document.getElementById('cutSel').value = String(state.cut);
    find.value = ''; find.setCustomValidity('');
    ['measure', 'event', 'bars'].forEach(k => syncSeg(k, state[k]));
    renderScatter.prev = null;
    hideTip(); renderAll();
  };
  document.querySelectorAll('[data-career]').forEach(b => {
    const o = D.occs.find(o => o.label.toLowerCase() === b.dataset.career.toLowerCase());
    if (!o) { b.disabled = true; return; }
    b.onclick = () => { setOcc(o.code); document.getElementById('spread').scrollIntoView({block: 'start'}); };
  });
  const controls = document.querySelector('.controls');
  const updateOffset = () => {
    const sticky = getComputedStyle(controls).position === 'sticky';
    document.documentElement.style.scrollPaddingTop = (sticky ? controls.offsetHeight + 16 : 18) + 'px';
  };
  new ResizeObserver(updateOffset).observe(controls); updateOffset();
  const links = Array.from(document.querySelectorAll('.section-nav a'));
  const updateNav = () => {
    const cutoff = (getComputedStyle(controls).position === 'sticky' ? controls.offsetHeight : 0) + 30;
    const current = links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top <= cutoff).pop();
    links.forEach(a => { if (a === current) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  };
  window.addEventListener('scroll', updateNav, {passive: true}); updateNav();
  renderScanTable(); renderAll();
  let lastW = innerWidth, t; const ro = new ResizeObserver(() => { if (Math.abs(innerWidth - lastW) < 2) return; lastW = innerWidth; clearTimeout(t); t = setTimeout(() => { renderScatter.prev = null; renderAll(); }, 150); });
  ro.observe(document.body);
  const rethem = () => { readColors(); renderAll(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rethem);
  new MutationObserver(rethem).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
}).catch(err => {
  document.querySelectorAll('.fig').forEach(f => f.innerHTML = '<p class="note">Could not load the data files. Keep the data/ and vendor/ folders next to index.html.</p>');
  console.error(err);
});
}