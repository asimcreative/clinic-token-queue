// Owner report: daily counts, waiting and visit times, fees, by doctor, by hour and the last seven days.
import { getState } from './store.js';
import { todayKey, tokenCode, groupLabel } from './queue.js';
import { VISITS, GROUPS } from './data.js';
import { esc, $, icon, money, time, minutes, dayName, plural, toast } from './ui.js';

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarize(tokens) {
  const seen = tokens.filter((t) => t.status === 'done');
  const waits = seen.map((t) => t.calledAt - t.createdAt);
  const visits = seen.filter((t) => t.doneAt).map((t) => t.doneAt - t.calledAt);
  return {
    issued: tokens.length,
    seen: seen.length,
    noshow: tokens.filter((t) => t.status === 'noshow').length,
    cancelled: tokens.filter((t) => t.status === 'cancelled').length,
    open: tokens.filter((t) => t.status === 'waiting' || t.status === 'called').length,
    avgWait: avg(waits),
    maxWait: waits.length ? Math.max(...waits) : null,
    avgVisit: avg(visits),
    fees: tokens.filter((t) => t.paid).reduce((n, t) => n + (Number(t.fee) || 0), 0),
  };
}
function busiest(tokens) {
  if (!tokens.length) return { label: 'None', note: '' };
  const counts = {};
  for (const t of tokens) { const h = new Date(t.createdAt).getHours(); counts[h] = (counts[h] || 0) + 1; }
  const [h, n] = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const f = (x) => new Date(2000, 0, 1, x).toLocaleTimeString('en-US', { hour: 'numeric' }).toLowerCase().replace(' ', '');
  return { label: `${f(+h)} to ${f(+h + 1)}`, note: `${n} tokens taken` };
}
const dur = (ms) => (ms === null ? 'None' : minutes(ms));

function hourChart(tokens) {
  if (!tokens.length) return '<p class="empty">No tokens on this day.</p>';
  const hours = tokens.map((t) => new Date(t.createdAt).getHours());
  const lo = Math.min(...hours), hi = Math.max(...hours);
  const bins = [];
  for (let h = lo; h <= hi; h++) bins.push({ h, n: hours.filter((x) => x === h).length });
  const max = Math.max(...bins.map((b) => b.n));
  const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : 10;
  const top = Math.ceil(max / step) * step;
  const W = 640, H = 220, L = 34, B = 28, T = 10;
  const bw = (W - L) / bins.length;
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const label = (h) => { const d = new Date(2000, 0, 1, h); return d.toLocaleTimeString('en-US', { hour: 'numeric' }).toLowerCase().replace(' ', ''); };
  let grid = '';
  for (let v = 0; v <= top; v += step) grid += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'grid' : 'base'}"/><text x="${L - 8}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}</text>`;
  const bars = bins.map((b, i) => {
    const w = Math.min(bw * 0.56, 48), x = L + i * bw + (bw - w) / 2, yy = y(b.n), h = Math.max(0, y(0) - yy);
    const r = Math.min(4, w / 2, h);
    const path = h > 0 ? `M${x} ${y(0)}V${yy + r}Q${x} ${yy} ${x + r} ${yy}H${x + w - r}Q${x + w} ${yy} ${x + w} ${yy + r}V${y(0)}Z` : '';
    return `<g class="bar" tabindex="0" data-tip="${label(b.h)} to ${label(b.h + 1)}: ${plural(b.n, 'token')}">
      <rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" class="hit"/>
      ${path ? `<path d="${path}"/>` : ''}
      <text x="${L + i * bw + bw / 2}" y="${H - 8}" class="axis" text-anchor="middle">${label(b.h)}</text>
    </g>`;
  }).join('');
  return `<div class="chart" id="hour-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tokens taken in each hour">${grid}${bars}</svg><div class="tip" hidden></div></div>
    <details class="as-table"><summary>Show as a table</summary><table class="mini"><thead><tr><th scope="col">Hour</th><th scope="col">Tokens</th></tr></thead><tbody>${bins.map((b) => `<tr><td>${label(b.h)} to ${label(b.h + 1)}</td><td class="num">${b.n}</td></tr>`).join('')}</tbody></table></details>`;
}

function barList(rows, total) {
  return `<ul class="barlist">${rows.map(([name, n]) => `<li><span class="bl-name">${esc(name)}</span><span class="bl-track"><span style="width:${total ? Math.round((n / total) * 100) : 0}%"></span></span><span class="bl-n">${n}</span></li>`).join('')}</ul>`;
}

export function screen() {
  let root;
  let date = todayKey();

  function dates(s) {
    const set = new Set(s.tokens.map((t) => t.date));
    set.add(todayKey());
    return [...set].sort().reverse();
  }

  function body(s) {
    const day = s.tokens.filter((t) => t.date === date);
    const k = summarize(day);
    const isToday = date === todayKey();
    const tile = (label, value, note = '') => `<div class="kpi"><span class="kpi-l">${label}</span><span class="kpi-v">${value}</span>${note ? `<span class="kpi-n">${note}</span>` : ''}</div>`;
    const kpis = [
      tile('Tokens issued', k.issued, `${day.filter((t) => t.source === 'phone').length} by phone, ${day.filter((t) => t.source === 'desk').length} at reception`),
      tile('Patients seen', k.seen, k.issued ? `${Math.round((k.seen / k.issued) * 100)}% of tokens` : ''),
      tile('No-shows', k.noshow, k.issued ? `${Math.round((k.noshow / k.issued) * 100)}% of tokens` : ''),
      tile('Cancelled', k.cancelled, 'by patient or reception'),
      tile(isToday ? 'Waiting or in room' : 'Left open', k.open, isToday ? 'right now' : 'not finished that day'),
      tile('Average wait', dur(k.avgWait), 'token to call, seen patients'),
      tile('Longest wait', dur(k.maxWait), 'seen patients'),
      tile('Busiest hour', busiest(day).label, busiest(day).note),
      tile('Average visit', dur(k.avgVisit), 'call to finish'),
      tile('Fees received', money(s, k.fees), `${money(s, day.filter((t) => t.paid === 'cash').reduce((n, t) => n + t.fee, 0))} cash, ${money(s, day.filter((t) => t.paid === 'bank').reduce((n, t) => n + t.fee, 0))} bank`),
    ].join('');

    const perDoctor = s.doctors.map((d) => ({ d, k: summarize(day.filter((t) => t.doctorId === d.id)) })).filter((x) => x.k.issued);
    const doctorTable = perDoctor.length ? `<div class="table-wrap"><table class="rtable"><thead><tr><th scope="col">Doctor</th><th scope="col" class="num">Tokens</th><th scope="col" class="num">Seen</th><th scope="col" class="num">No-shows</th><th scope="col" class="num">Cancelled</th><th scope="col" class="num">Average wait</th><th scope="col" class="num">Longest wait</th><th scope="col" class="num">Average visit</th><th scope="col" class="num">Fees received</th></tr></thead>
      <tbody>${perDoctor.map(({ d, k: x }) => `<tr><th scope="row">${esc(d.name)}<span class="psub">${esc(d.room)}</span></th><td class="num">${x.issued}</td><td class="num">${x.seen}</td><td class="num">${x.noshow}</td><td class="num">${x.cancelled}</td><td class="num">${dur(x.avgWait)}</td><td class="num">${dur(x.maxWait)}</td><td class="num">${dur(x.avgVisit)}</td><td class="num">${money(s, x.fees)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">All doctors</th><td class="num">${k.issued}</td><td class="num">${k.seen}</td><td class="num">${k.noshow}</td><td class="num">${k.cancelled}</td><td class="num">${dur(k.avgWait)}</td><td class="num">${dur(k.maxWait)}</td><td class="num">${dur(k.avgVisit)}</td><td class="num">${money(s, k.fees)}</td></tr></tfoot></table></div>` : '<p class="empty">No tokens on this day.</p>';

    const groups = Object.keys(GROUPS).map((g) => [groupLabel(g), day.filter((t) => t.group === g).length]).filter(([, n]) => n);
    const visits = Object.entries(VISITS).map(([v, label]) => [label, day.filter((t) => t.visit === v).length]).filter(([, n]) => n);

    const all = dates(s).slice(0, 7);
    const weekRows = all.map((dk) => ({ dk, k: summarize(s.tokens.filter((t) => t.date === dk)) }));
    const maxSeen = Math.max(1, ...weekRows.map((r) => r.k.seen));
    const week = `<div class="table-wrap"><table class="rtable week"><thead><tr><th scope="col">Day</th><th scope="col" class="num">Tokens</th><th scope="col">Seen</th><th scope="col" class="num">No-shows</th><th scope="col" class="num">Average wait</th><th scope="col" class="num">Fees received</th></tr></thead><tbody>
      ${weekRows.map(({ dk, k: x }) => `<tr class="${dk === date ? 'is-sel' : ''}"><th scope="row"><button type="button" class="link" data-date="${dk}">${dayName(dk, { weekday: 'short', day: 'numeric', month: 'short' })}${dk === todayKey() ? ' (today)' : ''}</button></th><td class="num">${x.issued}</td><td><span class="inline-bar"><span style="width:${Math.round((x.seen / maxSeen) * 100)}%"></span></span>${x.seen}</td><td class="num">${x.noshow}</td><td class="num">${dur(x.avgWait)}</td><td class="num">${money(s, x.fees)}</td></tr>`).join('')}
    </tbody></table></div>`;

    return `<div class="kpis">${kpis}</div>
      <div class="report-grid">
        <section class="card"><h2>Tokens by hour</h2><p class="muted small">When patients took their tokens on ${dayName(date, { weekday: 'long', day: 'numeric', month: 'long' })}.</p>${hourChart(day)}</section>
        <section class="card"><h2>Priority groups</h2>${groups.length ? barList(groups, k.issued) : '<p class="empty">No tokens.</p>'}<h2 class="mt">Reason for visit</h2>${visits.length ? barList(visits, k.issued) : '<p class="empty">No tokens.</p>'}</section>
      </div>
      <section class="card"><h2>By doctor</h2>${doctorTable}</section>
      <section class="card"><h2>Last ${plural(weekRows.length, 'day')} with tokens</h2>${week}</section>
      <p class="fine">Wait time runs from taking the token to being called. Visit time runs from being called to finishing. Averages use patients who were seen. Fees are what reception marked as paid.</p>`;
  }

  function csv(s) {
    const day = s.tokens.filter((t) => t.date === date).sort((a, b) => a.createdAt - b.createdAt);
    const cell = (v) => { let x = String(v ?? ''); if (/^[=+\-@]/.test(x)) x = "'" + x; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const head = ['Token', 'Patient', 'Phone', 'Doctor', 'Group', 'Reason', 'Taken by', 'Status', 'Taken at', 'Called at', 'Finished at', 'Wait (min)', 'Visit (min)', 'Fee', 'Paid'];
    const rows = day.map((t) => {
      const d = s.doctors.find((x) => x.id === t.doctorId);
      return [tokenCode(t), t.name, t.phone, d?.name, groupLabel(t.group), VISITS[t.visit], t.source === 'phone' ? 'Phone' : 'Reception', t.status, time(t.createdAt), time(t.calledAt), time(t.doneAt),
        t.calledAt ? Math.round((t.calledAt - t.createdAt) / 60000) : '', t.doneAt ? Math.round((t.doneAt - t.calledAt) / 60000) : '', t.fee, t.paid || ''];
    });
    return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  }

  function bindChart() {
    const chart = $('#hour-chart', root);
    if (!chart) return;
    const tip = $('.tip', chart);
    const show = (g) => {
      const box = g.querySelector('.hit').getBoundingClientRect();
      const c = chart.getBoundingClientRect();
      tip.textContent = g.dataset.tip;
      tip.hidden = false;
      tip.style.left = `${box.left - c.left + box.width / 2}px`;
      tip.style.top = `${Math.max(0, (g.querySelector('path')?.getBoundingClientRect().top ?? box.top + box.height) - c.top - 8)}px`;
    };
    chart.addEventListener('mouseover', (e) => { const g = e.target.closest('.bar'); if (g) show(g); });
    chart.addEventListener('focusin', (e) => { const g = e.target.closest('.bar'); if (g) show(g); });
    chart.addEventListener('mouseleave', () => { tip.hidden = true; });
    chart.addEventListener('focusout', () => { tip.hidden = true; });
  }

  function renderBody() {
    $('#ow-body', root).innerHTML = body(getState());
    bindChart();
  }

  return {
    mount(el, p) {
      root = el;
      const s = getState();
      if (p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) date = p.date;
      root.innerHTML = `<div class="page">
        <div class="page-head">
          <div><h1>Owner report</h1><p class="muted">Counts and times worked out from the token records on this device.</p></div>
          <div class="head-actions">
            <label class="field inline"><span class="lbl">Day</span><select id="ow-date">${dates(s).map((d) => `<option value="${d}" ${d === date ? 'selected' : ''}>${dayName(d)}${d === todayKey() ? ' (today)' : ''}</option>`).join('')}</select></label>
            <button type="button" class="btn ghost" id="ow-csv">${icon('download')}Download CSV</button>
            <button type="button" class="btn ghost" id="ow-print">${icon('print')}Print</button>
          </div>
        </div>
        <div id="ow-body"></div>
      </div>`;
      renderBody();
      $('#ow-date', root).addEventListener('change', (e) => { date = e.target.value; renderBody(); });
      $('#ow-print', root).addEventListener('click', () => window.print());
      $('#ow-csv', root).addEventListener('click', () => {
        const blob = new Blob(['﻿' + csv(getState())], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `tokens-${date}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('CSV downloaded');
      });
      $('#ow-body', root).addEventListener('click', (e) => {
        const b = e.target.closest('[data-date]');
        if (!b) return;
        date = b.dataset.date;
        $('#ow-date', root).value = date;
        renderBody();
        $('#ow-date', root).scrollIntoView({ block: 'nearest' });
      });
    },
    update(opts) {
      if (opts?.tick && date !== todayKey()) return;
      const open = $('#ow-body details[open]', root);
      renderBody();
      if (open) $('#ow-body details', root)?.setAttribute('open', '');
    },
  };
}
