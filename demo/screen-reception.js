// Reception desk: add walk-ins, see every line, take fees, fix mistakes, print slips.
import { getState, addToken, cancelToken, markNoShow, backToQueue, setPaid, editToken } from './store.js';
import { orderQueue, inRoom, placeOf, todayKey, tokenCode, whyText } from './queue.js';
import { GROUPS, VISITS } from './data.js';
import { esc, $, $$, icon, money, time, minutes, dayName, plural, statusChip, groupChip, sourceTag, toast, printHtml } from './ui.js';
import { qrSvg } from './qr.js';

export function slipHtml(s, t) {
  const d = s.doctors.find((x) => x.id === t.doctorId);
  const { ahead } = t.status === 'waiting' ? placeOf(s, t) : { ahead: 0 };
  return `<div class="slip">
    <p class="slip-clinic">${esc(s.settings.clinicName)}</p>
    <p class="slip-label">Token</p>
    <p class="slip-no">${tokenCode(t)}</p>
    <p class="slip-doc">${esc(d?.name || '')}<br>${esc(d?.room || '')}</p>
    <p>${esc(t.name)}</p>
    <p>${dayName(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}, ${time(t.createdAt)}</p>
    <p>${t.status === 'waiting' ? (ahead ? plural(ahead, 'person', 'people') + ' ahead' : 'You are next') : ''}</p>
    <p>${t.paid ? 'Fee paid' : 'Fee ' + money(s, t.fee) + ' due'}</p>
    <p class="slip-fine">Please wait for your number on the screen.</p>
  </div>`;
}

export function posterHtml(s) {
  const url = location.href.split('#')[0] + '#/take';
  return `<div class="poster">
    <p class="poster-clinic">${esc(s.settings.clinicName)}</p>
    <h1>Scan to take a token</h1>
    ${qrSvg(url, { label: 'QR code to take a token' })}
    <p>Open the camera on your phone and point it at the code.<br>Your number and your place in line show on your phone.</p>
    <p class="poster-url">${esc(url)}</p>
  </div>`;
}

export function screen() {
  let root;
  let filter = { q: '', doctor: 'all', status: 'active' };
  let lastId = '';
  let editId = '';

  const statuses = { active: ['waiting', 'called'], done: ['done'], missed: ['noshow'], cancelled: ['cancelled'], all: null };

  function stats(s) {
    const today = todayKey();
    const day = s.tokens.filter((t) => t.date === today);
    const seen = day.filter((t) => t.status === 'done');
    const waits = seen.map((t) => t.calledAt - t.createdAt);
    const avg = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;
    const fees = day.filter((t) => t.paid).reduce((n, t) => n + t.fee, 0);
    const tile = (label, value, ic) => `<div class="stat">${icon(ic)}<span class="stat-v">${value}</span><span class="stat-l">${label}</span></div>`;
    return tile('Waiting', day.filter((t) => t.status === 'waiting').length, 'list')
      + tile('In rooms', day.filter((t) => t.status === 'called').length, 'door')
      + tile('Seen today', seen.length, 'check')
      + tile('No-shows', day.filter((t) => t.status === 'noshow').length, 'alert')
      + tile('Average wait', waits.length ? minutes(avg) : 'None yet', 'clock')
      + tile('Fees received', money(s, fees), 'money');
  }

  function matches(t) {
    const q = filter.q.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return true;
    const code = tokenCode(t).toLowerCase();
    return t.name.toLowerCase().includes(q) || t.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '~') || code === q || code.replace('-', '') === q.replace('-', '');
  }

  function row(s, t, pos, why) {
    const now = Date.now();
    const waited = t.status === 'waiting' ? now - t.createdAt : t.calledAt ? t.calledAt - t.createdAt : null;
    const fee = t.paid
      ? `<span class="chip st-done">${icon('check')}${t.paid === 'bank' ? 'Bank' : 'Cash'}</span><button type="button" class="icon-btn" data-act="unpay" data-id="${t.id}" aria-label="Undo paid for ${tokenCode(t)}">${icon('x')}</button>`
      : t.status === 'cancelled' ? '<span class="muted">None</span>'
        : `<span class="fee-due">${money(s, t.fee)}</span><span class="pay"><button type="button" class="btn xs" data-act="cash" data-id="${t.id}" aria-label="Paid in cash, ${tokenCode(t)}">Cash</button><button type="button" class="btn xs" data-act="bank" data-id="${t.id}" aria-label="Paid by bank transfer, ${tokenCode(t)}">Bank</button></span>`;
    const acts = [];
    const edit = `<button type="button" class="icon-btn" data-act="edit" data-id="${t.id}" aria-label="Edit ${tokenCode(t)}" title="Edit">${icon('edit')}</button>`;
    if (t.status === 'waiting') {
      acts.push(edit);
      acts.push(`<button type="button" class="icon-btn" data-act="slip" data-id="${t.id}" aria-label="Print slip for ${tokenCode(t)}" title="Print slip">${icon('print')}</button>`);
      acts.push(`<button type="button" class="btn xs ghost danger" data-act="cancel" data-id="${t.id}">Cancel</button>`);
    } else if (t.status === 'called') {
      acts.push(edit);
      acts.push(`<button type="button" class="btn xs ghost danger" data-act="noshow" data-id="${t.id}">No-show</button>`);
    } else if (t.status === 'noshow' || t.status === 'cancelled') {
      acts.push(`<button type="button" class="btn xs ghost" data-act="back" data-id="${t.id}">${icon('undo')}Back in line</button>`);
    }
    const showStatus = filter.status !== 'active';
    return `<tr class="${t.status === 'called' ? 'is-room' : ''} ${t.id === lastId ? 'is-new' : ''}">
      <td class="tok"><b>${tokenCode(t)}</b>${pos ? `<span class="pos" title="${esc(why)}">${pos === 1 ? 'Next' : 'No. ' + pos}</span>` : t.status === 'called' && !showStatus ? '<span class="pos room">In room</span>' : ''}</td>
      <td><span class="pname">${esc(t.name)}</span><span class="psub">${t.phone ? esc(t.phone) : 'No phone'}</span></td>
      <td><span class="reason">${groupChip(t.group)}<span>${esc(VISITS[t.visit] || '')}</span></span><span class="psub">${sourceTag(t.source)}${why && why !== 'In arrival order' ? `<span class="why-tag">${esc(why)}</span>` : ''}</span></td>
      <td class="num">${waited !== null ? minutes(waited) : ''}<span class="psub">at ${time(t.createdAt)}</span></td>
      <td class="fee">${fee}</td>
      ${showStatus ? `<td>${statusChip(t.status)}</td>` : ''}
      <td class="acts">${acts.join('')}</td>
    </tr>`;
  }

  function list(s) {
    const today = todayKey();
    const want = statuses[filter.status];
    const doctors = s.doctors.filter((d) => filter.doctor === 'all' || d.id === filter.doctor);
    let shown = 0;
    const blocks = doctors.map((d) => {
      const tokens = s.tokens.filter((t) => t.doctorId === d.id && t.date === today);
      const room = inRoom(s, d.id, today);
      const line = orderQueue(s.settings.rules, s.tokens, d.id, today);
      let rows = [];
      if (filter.status === 'active') {
        if (room && matches(room)) rows.push(row(s, room));
        line.forEach((e, i) => { if (matches(e.t)) rows.push(row(s, e.t, i + 1, whyText(e))); });
      } else {
        rows = tokens.filter((t) => (!want || want.includes(t.status)) && matches(t)).sort((a, b) => b.createdAt - a.createdAt).map((t) => row(s, t));
      }
      shown += rows.length;
      if (!rows.length && filter.doctor === 'all') return '';
      return `<div class="doc-block">
        <div class="doc-block-head">
          <div><b>${esc(d.name)}</b><span class="muted">${esc(d.specialty)} · ${esc(d.room)}${d.active ? '' : ' · not in today'}</span></div>
          <div class="doc-block-meta"><span>${room ? `In room: <b>${tokenCode(room)}</b>` : 'Room free'}</span><span>${plural(line.length, 'waiting', 'waiting')}</span></div>
        </div>
        ${rows.length ? `<div class="table-wrap"><table class="qtable"><thead><tr><th scope="col">Token</th><th scope="col">Patient</th><th scope="col">Group and reason</th><th scope="col">Waited</th><th scope="col">Fee</th>${filter.status !== 'active' ? '<th scope="col">Status</th>' : ''}<th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<p class="empty">No patients match.</p>`}
      </div>`;
    }).join('');
    if (!shown) return `<div class="empty-state">${icon('search', 'big')}<h2>No patients match</h2><p>Try another name, number or filter.</p></div>`;
    return blocks;
  }

  function lastBox(s) {
    const t = s.tokens.find((x) => x.id === lastId);
    if (!t) return '';
    const d = s.doctors.find((x) => x.id === t.doctorId);
    const ahead = t.status === 'waiting' ? placeOf(s, t).ahead : null;
    return `<div class="last-token">
      <span class="lt-label">Token given</span>
      <span class="lt-no">${tokenCode(t)}</span>
      <span>${esc(t.name)} · ${esc(d?.room || '')}</span>
      <span class="muted">${ahead === null ? statusChip(t.status) : ahead === 0 ? 'Next in line' : plural(ahead, 'person', 'people') + ' ahead'}</span>
      <button type="button" class="btn ghost sm" data-act="slip" data-id="${t.id}">${icon('print')}Print slip</button>
    </div>`;
  }

  function options(s, selected, withAll) {
    return (withAll ? '<option value="all">All doctors</option>' : '') + s.doctors.map((d) => `<option value="${d.id}" ${d.id === selected ? 'selected' : ''}>${esc(d.name)} (${esc(d.room)})${d.active ? '' : ', not in'}</option>`).join('');
  }
  const groupOptions = (sel) => Object.entries(GROUPS).map(([k, g]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${g.label}</option>`).join('');
  const visitOptions = (sel) => Object.entries(VISITS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

  function render() {
    const s = getState();
    const firstActive = s.doctors.find((d) => d.active)?.id;
    root.innerHTML = `<div class="page">
      <div class="page-head">
        <div><h1>Reception</h1><p class="muted">${dayName(todayKey())} · ${esc(s.settings.clinicName)}</p></div>
        <div class="head-actions"><button type="button" class="btn ghost" id="print-qr">${icon('qr')}Print QR poster</button></div>
      </div>
      <div class="stats" id="rc-stats">${stats(s)}</div>
      <div class="split">
        <aside class="card form walkin">
          <h2>${icon('plus')}Add a walk-in</h2>
          <div id="last-box">${lastBox(s)}</div>
          <form id="walkin-form" novalidate>
            <label class="field"><span class="lbl">Patient name</span><input id="w-name" name="name" required maxlength="60" autocomplete="off"></label>
            <label class="field"><span class="lbl">Mobile number <em>optional</em></span><input id="w-phone" name="phone" inputmode="tel" maxlength="20" placeholder="0300-0000000" autocomplete="off"></label>
            <label class="field"><span class="lbl">Doctor</span><select id="w-doctor" name="doctorId">${options(s, firstActive)}</select></label>
            <div class="row2">
              <label class="field"><span class="lbl">Reason</span><select id="w-visit" name="visit">${visitOptions('new')}</select></label>
              <label class="field"><span class="lbl">Group</span><select id="w-group" name="group">${groupOptions('standard')}</select></label>
            </div>
            <label class="field"><span class="lbl">Fee</span><select id="w-paid" name="paid"><option value="">Not paid yet</option><option value="cash">Paid in cash</option><option value="bank">Paid by bank transfer</option></select></label>
            <p class="form-error" id="walkin-error" role="alert"></p>
            <button type="submit" class="btn primary block" id="add-walkin">${icon('ticket')}Give token</button>
          </form>
        </aside>
        <section class="card queue" aria-label="Today's lines">
          <div class="toolbar">
            <label class="search">${icon('search')}<span class="sr">Search</span><input id="rc-search" type="search" placeholder="Name, phone or token" value="${esc(filter.q)}"></label>
            <label><span class="sr">Doctor</span><select id="rc-doctor">${options(s, filter.doctor, true)}</select></label>
            <div class="seg small" role="group" aria-label="Show">
              ${[['active', 'Waiting'], ['done', 'Seen'], ['missed', 'No-show'], ['cancelled', 'Cancelled'], ['all', 'All']].map(([k, v]) => `<label><input type="radio" name="rc-status" value="${k}" ${filter.status === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
            </div>
          </div>
          <div id="rc-list">${list(s)}</div>
        </section>
      </div>
      <dialog id="edit-dialog" aria-labelledby="edit-title">
        <form method="dialog" id="edit-form" class="form">
          <h2 id="edit-title">Edit token</h2>
          <label class="field"><span class="lbl">Patient name</span><input name="name" required maxlength="60"></label>
          <label class="field"><span class="lbl">Mobile number</span><input name="phone" inputmode="tel" maxlength="20"></label>
          <label class="field" id="edit-doctor-field"><span class="lbl">Doctor</span><select name="doctorId">${options(s)}</select></label>
          <div class="row2">
            <label class="field"><span class="lbl">Reason</span><select name="visit">${visitOptions()}</select></label>
            <label class="field"><span class="lbl">Group</span><select name="group">${groupOptions()}</select></label>
          </div>
          <p class="hint">Changing the doctor gives a new token number for that doctor.</p>
          <div class="dialog-actions"><button type="button" class="btn ghost" id="edit-close">Close</button><button type="submit" class="btn primary" id="edit-save" value="save">Save</button></div>
        </form>
      </dialog>
    </div>`;
    bind();
  }

  function bind() {
    $('#walkin-form', root).addEventListener('submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      const err = $('#walkin-error', root);
      if (String(data.name).trim().length < 2) { err.textContent = 'Please enter the patient name.'; $('#w-name', root).focus(); return; }
      err.textContent = '';
      const t = addToken({ ...data, source: 'desk' });
      lastId = t.id;
      $('#w-name', root).value = '';
      $('#w-phone', root).value = '';
      $('#w-group', root).value = 'standard';
      $('#w-paid', root).value = '';
      $('#last-box', root).innerHTML = lastBox(getState());
      $('#rc-list', root).innerHTML = list(getState());
      toast(`Token ${tokenCode(t)} given to ${t.name}`);
      $('#w-name', root).focus();
    });
    $('#rc-search', root).addEventListener('input', (e) => { filter.q = e.target.value; $('#rc-list', root).innerHTML = list(getState()); });
    $('#rc-doctor', root).addEventListener('change', (e) => { filter.doctor = e.target.value; $('#rc-list', root).innerHTML = list(getState()); });
    $$('input[name="rc-status"]', root).forEach((r) => r.addEventListener('change', (e) => { filter.status = e.target.value; $('#rc-list', root).innerHTML = list(getState()); }));
    $('#print-qr', root).addEventListener('click', () => printHtml(posterHtml(getState())));
    $('.page', root).addEventListener('click', onAction);
    const dlg = $('#edit-dialog', root);
    $('#edit-close', root).addEventListener('click', () => dlg.close());
    $('#edit-form', root).addEventListener('submit', (e) => {
      const data = Object.fromEntries(new FormData(e.target));
      if (String(data.name).trim().length < 2) { e.preventDefault(); return; }
      editToken(editId, data);
      toast('Token updated');
    });
  }

  function onAction(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.dataset.id;
    const s = getState();
    const t = s.tokens.find((x) => x.id === id);
    if (!t) return;
    const act = b.dataset.act;
    if (act === 'cash' || act === 'bank') { setPaid(id, act); toast(`${tokenCode(t)} fee marked paid (${act === 'bank' ? 'bank transfer' : 'cash'})`); }
    else if (act === 'unpay') setPaid(id, null);
    else if (act === 'cancel') { if (confirm(`Cancel token ${tokenCode(t)} for ${t.name}?`)) { cancelToken(id); toast(`${tokenCode(t)} cancelled`); } }
    else if (act === 'noshow') { markNoShow(id); toast(`${tokenCode(t)} marked as no-show`); }
    else if (act === 'back') { backToQueue(id); toast(`${tokenCode(t)} is back in line`); }
    else if (act === 'slip') printHtml(slipHtml(s, t));
    else if (act === 'edit') {
      editId = id;
      const f = $('#edit-form', root);
      $('#edit-title', root).textContent = `Edit token ${tokenCode(t)}`;
      f.name.value = t.name;
      f.phone.value = t.phone;
      f.doctorId.value = t.doctorId;
      f.visit.value = t.visit;
      f.group.value = t.group;
      $('#edit-doctor-field', root).hidden = t.status !== 'waiting';
      $('#edit-dialog', root).showModal();
    }
  }

  return {
    mount(el) { root = el; render(); },
    update() {
      const s = getState();
      $('#rc-stats', root).innerHTML = stats(s);
      $('#rc-list', root).innerHTML = list(s);
      $('#last-box', root).innerHTML = lastBox(s);
    },
  };
}
