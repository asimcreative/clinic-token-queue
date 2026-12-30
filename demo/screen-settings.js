// Settings: clinic details, the fair ordering rules, doctors and rooms. Saves as you change things.
import { getState, commit } from './store.js';
import { orderQueue, todayKey, tokenCode, whyText, groupLabel } from './queue.js';
import { esc, $, $$, icon, time, toast, groupChip } from './ui.js';
import { unlockSound, chime, speak, spokenToken } from './sound.js';

export function screen() {
  let root;
  let previewDoctor = 'd2';

  function preview(s) {
    const d = s.doctors.find((x) => x.id === previewDoctor) || s.doctors[0];
    if (!d) return '';
    const line = orderQueue(s.settings.rules, s.tokens, d.id, todayKey());
    return `<div class="preview-head">
        <label class="field inline"><span class="lbl">Line now for</span><select id="pv-doctor">${s.doctors.map((x) => `<option value="${x.id}" ${x.id === d.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      </div>
      ${line.length ? `<ol class="preview-list">${line.map((e) => `<li><b>${tokenCode(e.t)}</b><span>took token ${time(e.t.createdAt)}</span>${groupChip(e.t.group)}<span class="why">${esc(whyText(e))}</span></li>`).join('')}</ol>` : '<p class="empty">No one is waiting for this doctor right now.</p>'}`;
  }

  function groupRows(r) {
    return r.groups.map((g, i) => `<li>
      <label class="check"><input type="checkbox" id="grp-${g.id}" data-group="${g.id}" ${g.on ? 'checked' : ''}><span>${esc(groupLabel(g.id))}${g.id === 'emergency' && r.emergencyFirst ? ' <small class="muted">(always first, see above)</small>' : ''}</span></label>
      <span class="order-btns">
        <button type="button" class="icon-btn" data-move="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(groupLabel(g.id))} up">${icon('up')}</button>
        <button type="button" class="icon-btn" data-move="${i}" data-dir="1" ${i === r.groups.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(groupLabel(g.id))} down">${icon('down')}</button>
      </span>
    </li>`).join('');
  }

  function doctorRows(s) {
    return s.doctors.map((d) => `<tr data-doc="${d.id}">
      <td><input aria-label="Doctor name" data-f="name" value="${esc(d.name)}" maxlength="40"></td>
      <td><input aria-label="Specialty" data-f="specialty" value="${esc(d.specialty)}" maxlength="40"></td>
      <td><input aria-label="Room" data-f="room" value="${esc(d.room)}" maxlength="20" class="w-s"></td>
      <td><input aria-label="Token letter" data-f="prefix" value="${esc(d.prefix)}" maxlength="2" class="w-xs"></td>
      <td><input aria-label="Fee" data-f="fee" type="number" min="0" step="50" value="${Number(d.fee) || 0}" class="w-s"></td>
      <td><input aria-label="Minutes per patient" data-f="minutes" type="number" min="1" max="120" value="${Number(d.minutes) || 10}" class="w-xs"></td>
      <td><label class="check"><input type="checkbox" data-f="active" ${d.active ? 'checked' : ''}><span>In today</span></label></td>
    </tr>`).join('');
  }

  function render() {
    const s = getState();
    const st = s.settings;
    const r = st.rules;
    root.innerHTML = `<div class="page settings-page">
      <div class="page-head"><div><h1>Settings</h1><p class="muted">Changes save at once and show on every open screen.</p></div></div>
      <div class="settings-grid">
        <div class="col">
        <section class="card form" aria-labelledby="h-rules">
          <h2 id="h-rules">${icon('list')}Fair ordering rules</h2>
          <p class="muted small">Your clinic decides who goes first. Every screen shows the reason for each place in line.</p>
          <fieldset class="field"><legend>Order of the line</legend>
            <div class="seg">
              <label><input type="radio" name="mode" value="priority" id="rule-mode-priority" ${r.mode === 'priority' ? 'checked' : ''}><span>Priority groups first</span></label>
              <label><input type="radio" name="mode" value="arrival" id="rule-mode-arrival" ${r.mode === 'arrival' ? 'checked' : ''}><span>Arrival order only</span></label>
            </div>
          </fieldset>
          <label class="check big-check"><input type="checkbox" id="rule-emergency" ${r.emergencyFirst ? 'checked' : ''}><span><b>Emergency patients always go first</b><small>Reception marks a patient as Emergency. This works in both orders.</small></span></label>
          <fieldset class="field" ${r.mode === 'arrival' ? 'disabled' : ''} id="groups-field"><legend>Priority groups, highest first</legend>
            <ul class="group-list" id="group-list">${groupRows(r)}</ul>
          </fieldset>
          <label class="field"><span class="lbl">Fair turn for standard patients</span>
            <select id="rule-fair" ${r.mode === 'arrival' ? 'disabled' : ''}>
              <option value="0" ${+r.fairEvery === 0 ? 'selected' : ''}>Off: priority patients always go first</option>
              ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${+r.fairEvery === n ? 'selected' : ''}>After ${n} priority patient${n > 1 ? 's' : ''} in a row, call one standard patient</option>`).join('')}
            </select>
          </label>
          <fieldset class="field"><legend>When a no-show patient comes back</legend>
            <div class="seg">
              <label><input type="radio" name="noshow" value="end" ${r.noShowReturn === 'end' ? 'checked' : ''}><span>End of the line</span></label>
              <label><input type="radio" name="noshow" value="place" ${r.noShowReturn === 'place' ? 'checked' : ''}><span>Their old place</span></label>
            </div>
          </fieldset>
        </section>
        </div>
        <div class="col">
        <section class="card" aria-labelledby="h-preview">
          <h2 id="h-preview">${icon('ticket')}The line with these rules</h2>
          <div id="preview">${preview(s)}</div>
        </section>
        <section class="card form" aria-labelledby="h-clinic">
          <h2 id="h-clinic">${icon('gear')}Clinic</h2>
          <div class="row2">
            <label class="field"><span class="lbl">Clinic name</span><input id="s-name" value="${esc(st.clinicName)}" maxlength="50"></label>
            <label class="field"><span class="lbl">Currency shown</span><input id="s-currency" value="${esc(st.currency)}" maxlength="6"></label>
          </div>
          <label class="check"><input type="checkbox" id="s-phone" ${st.phoneTokens ? 'checked' : ''}><span>Patients can take tokens on their phone</span></label>
          <label class="check"><input type="checkbox" id="s-phone-priority" ${st.phonePriority ? 'checked' : ''}><span>Patients can choose a priority group on their phone</span></label>
          <label class="field"><span class="lbl">Phone tokens per doctor per day</span><input id="s-limit" type="number" min="1" max="500" value="${Number(st.dailyLimit) || 40}" class="w-s"></label>
          <label class="field"><span class="lbl">TV call-out words</span><input id="s-announce" value="${esc(st.announce)}" maxlength="120"><span class="hint">Use {token} and {room}. Patient names are never shown or read out on the TV.</span></label>
          <div class="row2 end">
            <label class="field"><span class="lbl">Say it</span><select id="s-repeat">${[1, 2, 3].map((n) => `<option value="${n}" ${+st.repeat === n ? 'selected' : ''}>${n === 1 ? 'Once' : n === 2 ? 'Twice' : 'Three times'}</option>`).join('')}</select></label>
            <button type="button" class="btn ghost" id="s-test">${icon('speaker')}Test the call-out</button>
          </div>
        </section>
        </div>
        <section class="card wide" aria-labelledby="h-doctors">
          <h2 id="h-doctors">${icon('user')}Doctors and rooms</h2>
          <p class="muted small">Fees and minutes per patient are your own numbers. Minutes are used for wait estimates until a doctor has seen three patients that day.</p>
          <div class="table-wrap"><table class="rtable edit-table"><thead><tr><th scope="col">Name</th><th scope="col">Specialty</th><th scope="col">Room</th><th scope="col">Letter</th><th scope="col">Fee (${esc(st.currency)})</th><th scope="col">Minutes</th><th scope="col">Today</th></tr></thead><tbody id="doc-rows">${doctorRows(s)}</tbody></table></div>
          <button type="button" class="btn ghost" id="add-doctor">${icon('plus')}Add a doctor</button>
        </section>
      </div>
    </div>`;
    bind();
  }

  const saveRules = (fn, msg = 'Rules saved') => { commit((s) => fn(s.settings.rules)); toast(msg); };
  const saveSetting = (k, v) => { commit((s) => { s.settings[k] = v; }); toast('Saved'); };

  function bind() {
    const page = $('.page', root);
    $$('input[name="mode"]', root).forEach((x) => x.addEventListener('change', (e) => {
      saveRules((r) => { r.mode = e.target.value; });
      $('#groups-field', root).disabled = e.target.value === 'arrival';
      $('#rule-fair', root).disabled = e.target.value === 'arrival';
    }));
    $('#rule-emergency', root).addEventListener('change', (e) => {
      saveRules((r) => { r.emergencyFirst = e.target.checked; });
      $('#group-list', root).innerHTML = groupRows(getState().settings.rules);
    });
    $('#rule-fair', root).addEventListener('change', (e) => saveRules((r) => { r.fairEvery = Number(e.target.value); }));
    $$('input[name="noshow"]', root).forEach((x) => x.addEventListener('change', (e) => saveRules((r) => { r.noShowReturn = e.target.value; })));
    $('#group-list', root).addEventListener('change', (e) => {
      const id = e.target.dataset.group;
      if (id) saveRules((r) => { r.groups.find((g) => g.id === id).on = e.target.checked; });
    });
    $('#group-list', root).addEventListener('click', (e) => {
      const b = e.target.closest('[data-move]');
      if (!b) return;
      const i = Number(b.dataset.move), j = i + Number(b.dataset.dir);
      saveRules((r) => { const [g] = r.groups.splice(i, 1); r.groups.splice(j, 0, g); }, 'Order saved');
      $('#group-list', root).innerHTML = groupRows(getState().settings.rules);
      const again = $(`[data-move="${j}"][data-dir="${b.dataset.dir}"]`, root) || $(`[data-move="${j}"]`, root);
      again?.focus();
    });
    $('#preview', root).addEventListener('change', (e) => { if (e.target.id === 'pv-doctor') { previewDoctor = e.target.value; $('#preview', root).innerHTML = preview(getState()); } });

    $('#s-name', root).addEventListener('change', (e) => saveSetting('clinicName', e.target.value.trim() || 'Clinic'));
    $('#s-currency', root).addEventListener('change', (e) => saveSetting('currency', e.target.value.trim() || 'Rs'));
    $('#s-phone', root).addEventListener('change', (e) => saveSetting('phoneTokens', e.target.checked));
    $('#s-phone-priority', root).addEventListener('change', (e) => saveSetting('phonePriority', e.target.checked));
    $('#s-limit', root).addEventListener('change', (e) => saveSetting('dailyLimit', Math.max(1, Number(e.target.value) || 40)));
    $('#s-announce', root).addEventListener('change', (e) => saveSetting('announce', e.target.value.trim() || 'Token {token}, please go to {room}.'));
    $('#s-repeat', root).addEventListener('change', (e) => saveSetting('repeat', Number(e.target.value)));
    $('#s-test', root).addEventListener('click', () => {
      const st = getState().settings;
      unlockSound();
      chime();
      setTimeout(() => speak(st.announce.replace(/\{token\}/g, spokenToken('A-12')).replace(/\{room\}/g, 'Room 1'), 1), 900);
    });

    $('#doc-rows', root).addEventListener('change', (e) => {
      const f = e.target.dataset.f;
      const id = e.target.closest('[data-doc]')?.dataset.doc;
      if (!f || !id) return;
      let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim();
      if (f === 'fee') v = Math.max(0, Number(v) || 0);
      if (f === 'minutes') v = Math.min(120, Math.max(1, Number(v) || 10));
      if (f === 'prefix') v = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'X';
      commit((s) => { s.doctors.find((d) => d.id === id)[f] = v; });
      toast('Doctor saved');
    });
    $('#add-doctor', root).addEventListener('click', () => {
      commit((s) => {
        const used = new Set(s.doctors.map((d) => d.prefix));
        const prefix = [...'ABCDEFGHJKLMNPQRSTUVWXYZ'].find((c) => !used.has(c)) || 'Z';
        s.doctors.push({ id: 'd' + Date.now().toString(36), name: 'New doctor', specialty: 'General physician', room: `Room ${s.doctors.length + 1}`, prefix, fee: 1000, minutes: 10, active: false });
      });
      $('#doc-rows', root).innerHTML = doctorRows(getState());
      const rows = $$('#doc-rows tr', root);
      rows[rows.length - 1].querySelector('input').select();
      toast('Doctor added. Tick "In today" when they start.');
    });
    page.addEventListener('submit', (e) => e.preventDefault());
  }

  return {
    mount(el) { root = el; render(); },
    update() {
      const s = getState();
      $('#preview', root).innerHTML = preview(s);
      // Doctors may change on another screen; refresh the table unless someone is typing in it.
      if (!root.querySelector('#doc-rows')?.contains(document.activeElement)) $('#doc-rows', root).innerHTML = doctorRows(s);
    },
  };
}
