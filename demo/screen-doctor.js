// Doctor room: who is in the room, call the next patient, call again, mark a no-show.
import { getState, callNext, callAgain, markNoShow, finishVisit } from './store.js';
import { orderQueue, inRoom, todayKey, tokenCode, whyText, visitMinutes } from './queue.js';
import { VISITS } from './data.js';
import { esc, $, icon, time, minutes, plural, groupChip, toast } from './ui.js';

export function screen() {
  let root;
  let doctorId = '';

  function main(s) {
    const today = todayKey();
    const d = s.doctors.find((x) => x.id === doctorId);
    if (!d) return `<div class="card empty-state">${icon('user', 'big')}<h2>No doctor found</h2><p>Add a doctor in Settings.</p></div>`;
    const now = Date.now();
    const current = inRoom(s, d.id, today);
    const line = orderQueue(s.settings.rules, s.tokens, d.id, today);
    const day = s.tokens.filter((t) => t.doctorId === d.id && t.date === today);
    const seen = day.filter((t) => t.status === 'done');
    const waits = seen.map((t) => t.calledAt - t.createdAt);
    const next = line[0];
    const earlier = day.filter((t) => t.status === 'done' || t.status === 'noshow').sort((a, b) => (b.doneAt || b.noShowAt || b.calledAt) - (a.doneAt || a.noShowAt || a.calledAt)).slice(0, 5);

    let card;
    if (current) {
      card = `<p class="eyebrow">${icon('door')}${esc(d.room)} · In room now</p>
        <div class="now-no" id="now-token">${tokenCode(current)}</div>
        <div class="now-name">${esc(current.name)}</div>
        <div class="now-meta">${groupChip(current.group)}<span>${esc(VISITS[current.visit] || '')}</span><span>Waited ${minutes(current.calledAt - current.createdAt)}</span><span>In room ${minutes(now - current.calledAt)}</span>${current.recalls ? `<span>Called ${current.recalls + 1} times</span>` : ''}</div>
        <div class="now-actions">
          <button type="button" class="btn primary big" id="call-next" data-act="next">${icon('next')}${next ? `Finish and call ${tokenCode(next.t)}` : 'Finish visit'}</button>
          <button type="button" class="btn" id="call-again" data-act="again">${icon('repeat')}Call again</button>
          <button type="button" class="btn ghost danger" id="no-show" data-act="noshow">${icon('alert')}No-show</button>
          ${next ? `<button type="button" class="btn ghost" id="finish-only" data-act="finish">${icon('check')}Finish, call later</button>` : ''}
        </div>`;
    } else if (next) {
      card = `<p class="eyebrow">${icon('door')}${esc(d.room)} · Room is free</p>
        <div class="now-free">Next is <b>${tokenCode(next.t)}</b>, ${esc(next.t.name)}</div>
        <div class="now-actions"><button type="button" class="btn primary big" id="call-next" data-act="next">${icon('next')}Call ${tokenCode(next.t)}</button></div>`;
    } else {
      card = `<p class="eyebrow">${icon('door')}${esc(d.room)} · Room is free</p>
        <div class="empty-state flat">${icon('check', 'big')}<h2>No one is waiting</h2><p>New tokens show here as soon as they are taken.</p></div>`;
    }

    return `<div class="dr-grid">
      <section class="card now-card ${current ? 'busy' : ''}">${card}</section>
      <div class="stats compact">
        <div class="stat"><span class="stat-v">${line.length}</span><span class="stat-l">Waiting</span></div>
        <div class="stat"><span class="stat-v">${seen.length}</span><span class="stat-l">Seen today</span></div>
        <div class="stat"><span class="stat-v">${seen.length ? minutes(waits.reduce((a, b) => a + b, 0) / waits.length) : 'None'}</span><span class="stat-l">Average wait</span></div>
        <div class="stat"><span class="stat-v">${Math.round(visitMinutes(s, d.id, today))} min</span><span class="stat-l">Average visit</span></div>
      </div>
      <section class="card next-card">
        <h2>Next in line <span class="count">${line.length}</span></h2>
        ${line.length ? `<ol class="next-list">${line.map((e, i) => `<li>
          <span class="nl-pos">${i + 1}</span>
          <span class="nl-tok">${tokenCode(e.t)}</span>
          <span class="nl-main"><b>${esc(e.t.name)}</b><span>${esc(VISITS[e.t.visit] || '')} · took token ${time(e.t.createdAt)} · waiting ${minutes(now - e.t.createdAt)}</span></span>
          <span class="nl-why">${groupChip(e.t.group)}<span class="why">${esc(whyText(e))}</span></span>
        </li>`).join('')}</ol>` : `<p class="empty">The line is empty.</p>`}
      </section>
      <section class="card earlier-card">
        <h2>Earlier today</h2>
        ${earlier.length ? `<ul class="earlier">${earlier.map((t) => `<li><b>${tokenCode(t)}</b><span>${esc(t.name)}</span><span class="muted">${t.status === 'noshow' ? 'No-show' : `${minutes(t.doneAt - t.calledAt)} visit`}</span><span class="muted">${time(t.doneAt || t.noShowAt || t.calledAt)}</span></li>`).join('')}</ul>` : '<p class="empty">No finished visits yet today.</p>'}
      </section>
    </div>`;
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = getState();
    const current = inRoom(s, doctorId, todayKey());
    const d = s.doctors.find((x) => x.id === doctorId);
    if (b.dataset.act === 'next') {
      const t = callNext(doctorId);
      toast(t ? `Calling ${tokenCode(t)} to ${d.room}` : 'Visit finished. No one is waiting.');
    } else if (b.dataset.act === 'again' && current) { callAgain(current.id); toast(`Calling ${tokenCode(current)} again`); }
    else if (b.dataset.act === 'noshow' && current) { markNoShow(current.id); toast(`${tokenCode(current)} marked as no-show`); }
    else if (b.dataset.act === 'finish' && current) { finishVisit(current.id); toast('Visit finished'); }
  }

  return {
    mount(el, p) {
      root = el;
      const s = getState();
      doctorId = s.doctors.some((d) => d.id === p.d) ? p.d : (s.doctors.find((d) => d.active) || s.doctors[0])?.id;
      const d = s.doctors.find((x) => x.id === doctorId);
      root.innerHTML = `<div class="page doctor-page">
        <div class="page-head">
          <div><h1>${esc(d?.name || 'Doctor')}</h1><p class="muted">${esc(d?.specialty || '')} · ${esc(d?.room || '')}</p></div>
          <label class="field inline"><span class="lbl">Doctor screen for</span><select id="dr-pick">${s.doctors.map((x) => `<option value="${x.id}" ${x.id === doctorId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        </div>
        <div id="dr-main">${main(s)}</div>
      </div>`;
      $('#dr-pick', root).addEventListener('change', (e) => { location.hash = `#/doctor?d=${e.target.value}`; });
      $('.page', root).addEventListener('click', onClick);
    },
    update() { $('#dr-main', root).innerHTML = main(getState()); },
  };
}
