// Patient phone: take a token, then watch your place in line.
import { getState, addToken, cancelToken, myTokenIds, phoneCount } from './store.js';
import { orderQueue, inRoom, placeOf, todayKey, tokenCode, visitMinutes, groupLabel } from './queue.js';
import { VISITS } from './data.js';
import { esc, $, icon, money, time, about, plural, statusChip, toast } from './ui.js';
import { unlockSound, soundReady, chime } from './sound.js';

function myTokensToday(s) {
  const ids = myTokenIds();
  const today = todayKey();
  return s.tokens.filter((t) => ids.includes(t.id) && t.date === today).sort((a, b) => b.createdAt - a.createdAt);
}

function mineList(s, activeId) {
  const mine = myTokensToday(s);
  if (!mine.length || (mine.length === 1 && mine[0].id === activeId)) return '';
  return `<section class="card mine" aria-label="Tokens on this phone">
    <h2 class="h-sm">Tokens on this phone today</h2>
    <ul class="mine-list">${mine.map((t) => {
      const d = s.doctors.find((x) => x.id === t.doctorId);
      return `<li><a href="#/my?t=${esc(t.id)}" class="${t.id === activeId ? 'is-active' : ''}"><b>${tokenCode(t)}</b><span>${esc(t.name)} · ${esc(d?.name || '')}</span>${statusChip(t.status)}</a></li>`;
    }).join('')}</ul>
  </section>`;
}

// ---------- take a token ----------
export function takeScreen() {
  let root;
  let chosen = '';

  function doctorOptions(s) {
    const today = todayKey();
    const active = s.doctors.filter((d) => d.active);
    if (!active.length) return '<p class="empty">No doctor is in today. Please ask at reception.</p>';
    return active.map((d) => {
      const waiting = orderQueue(s.settings.rules, s.tokens, d.id, today).length;
      const now = inRoom(s, d.id, today);
      const wait = Math.round(waiting * visitMinutes(s, d.id, today));
      const full = phoneCount(s, d.id, today) >= Number(s.settings.dailyLimit);
      return `<label class="doc-option${full ? ' is-full' : ''}">
        <input type="radio" name="doctor" value="${d.id}" ${chosen === d.id ? 'checked' : ''} ${full ? 'disabled' : ''}>
        <span class="doc-body">
          <span class="doc-name">${esc(d.name)}</span>
          <span class="doc-spec">${esc(d.specialty)} · ${esc(d.room)}</span>
          <span class="doc-meta">${full ? 'Phone tokens are full today. Please ask at reception.' : `${plural(waiting, 'person', 'people')} waiting · about ${about(wait)}`}</span>
        </span>
        <span class="doc-side">
          <span class="doc-now">${now ? `Now <b>${tokenCode(now)}</b>` : 'Free now'}</span>
          <span class="doc-fee">Fee ${money(s, d.fee)}</span>
        </span>
      </label>`;
    }).join('');
  }

  function priorityField(s) {
    const r = s.settings.rules;
    if (!s.settings.phonePriority || r.mode === 'arrival') return '';
    const groups = r.groups.filter((g) => g.on && g.id !== 'emergency');
    if (!groups.length) return '';
    return `<fieldset class="field">
      <legend>Do you need priority?</legend>
      <div class="seg wrap">
        <label><input type="radio" name="group" value="standard" checked><span>No</span></label>
        ${groups.map((g) => `<label><input type="radio" name="group" value="${g.id}"><span>${esc(groupLabel(g.id))}</span></label>`).join('')}
      </div>
      <p class="hint">Reception may ask to confirm. For an emergency, go to reception straight away.</p>
    </fieldset>`;
  }

  function render() {
    const s = getState();
    if (!s.settings.phoneTokens) {
      root.innerHTML = `<div class="phone-page"><section class="hello"><p class="eyebrow">${esc(s.settings.clinicName)}</p><h1>Take a token</h1></section>
        <div class="card empty-state">${icon('desk', 'big')}<h2>Phone tokens are closed right now</h2><p>Please take your token at reception.</p></div>${mineList(s)}</div>`;
      return;
    }
    root.innerHTML = `<div class="phone-page">
      <section class="hello">
        <p class="eyebrow">${esc(s.settings.clinicName)}</p>
        <h1>Take a token</h1>
        <p class="muted">Get your number on your phone, then sit anywhere nearby. This page and the waiting room screen show when it is your turn.</p>
      </section>
      <div id="mine">${mineList(s)}</div>
      <form id="take-form" class="card form" novalidate>
        <fieldset class="field">
          <legend>Choose a doctor</legend>
          <div id="doctor-list" class="doc-options">${doctorOptions(s)}</div>
        </fieldset>
        <label class="field"><span class="lbl">Patient name</span><input id="p-name" name="name" autocomplete="name" required maxlength="60" placeholder="For example Ayesha Khan"></label>
        <label class="field"><span class="lbl">Mobile number <em>optional</em></span><input id="p-phone" name="phone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="0300-0000000"></label>
        <fieldset class="field">
          <legend>Reason for visit</legend>
          <div class="seg">${Object.entries(VISITS).map(([k, v], i) => `<label><input type="radio" name="visit" value="${k}" ${i ? '' : 'checked'}><span>${v}</span></label>`).join('')}</div>
        </fieldset>
        ${priorityField(s)}
        <p class="form-error" id="take-error" role="alert"></p>
        <button class="btn primary big" id="get-token" type="submit">${icon('ticket')}Get my token</button>
        <p class="fine">This app keeps the queue only. It does not give medical advice.</p>
      </form>
    </div>`;
    root.querySelector('#take-form').addEventListener('submit', submit);
    root.querySelector('#doctor-list').addEventListener('change', (e) => { if (e.target.name === 'doctor') chosen = e.target.value; });
  }

  function submit(e) {
    e.preventDefault();
    const f = e.target;
    const data = new FormData(f);
    const err = root.querySelector('#take-error');
    const name = String(data.get('name') || '').trim();
    if (!data.get('doctor')) { err.textContent = 'Please choose a doctor.'; return; }
    if (name.length < 2) { err.textContent = 'Please enter the patient name.'; root.querySelector('#p-name').focus(); return; }
    const t = addToken({ doctorId: data.get('doctor'), name, phone: data.get('phone'), visit: data.get('visit'), group: data.get('group') || 'standard', source: 'phone' });
    location.hash = `#/my?t=${t.id}`;
  }

  return {
    mount(el) { root = el; render(); },
    update() {
      const s = getState();
      const list = root.querySelector('#doctor-list');
      if (!list || !s.settings.phoneTokens) { if (!root.querySelector('#take-form')) render(); return; }
      list.innerHTML = doctorOptions(s);
      root.querySelector('#mine').innerHTML = mineList(s);
    },
  };
}

// ---------- your token ----------
export function myScreen() {
  let root;
  let id = '';
  let seenCall = 0;

  function token(s) {
    return s.tokens.find((t) => t.id === id) || null;
  }

  function ticket(s, t) {
    const d = s.doctors.find((x) => x.id === t.doctorId);
    const fee = t.paid ? `<span class="paid">${icon('check')}Fee paid (${t.paid === 'bank' ? 'bank transfer' : 'cash'})</span>` : `Fee ${money(s, t.fee)}, pay at reception`;
    let body = '';
    if (t.status === 'waiting') {
      const { ahead, minutes } = placeOf(s, t);
      const now = inRoom(s, t.doctorId, t.date);
      const dots = Array.from({ length: Math.min(ahead, 8) }, () => '<i></i>').join('') + (ahead > 8 ? `<span>+${ahead - 8}</span>` : '');
      body = `<div class="line" aria-hidden="true">${dots}<b>You</b></div>
        <dl class="facts">
          <div><dt>Ahead of you</dt><dd id="ahead">${ahead === 0 ? 'You are next' : plural(ahead, 'person', 'people')}</dd></div>
          <div><dt>Estimated wait</dt><dd>${ahead === 0 && !now ? 'Any moment' : 'About ' + about(minutes)}</dd></div>
          <div><dt>Now in room</dt><dd>${now ? tokenCode(now) : 'No one'}</dd></div>
          <div><dt>Taken at</dt><dd>${time(t.createdAt)}</dd></div>
        </dl>
        <p class="note">The estimate uses today's average visit time. Emergencies may go first.</p>`;
    } else if (t.status === 'called') {
      body = `<div class="turn" role="alert"><b>It is your turn</b><span>Please go to ${esc(d?.room || 'the room')} now.</span></div>`;
    } else if (t.status === 'done') {
      body = `<div class="end-note">${icon('heart')}<b>Visit finished</b><span>Thank you. We wish you good health.</span></div>`;
    } else if (t.status === 'noshow') {
      body = `<div class="end-note warn">${icon('alert')}<b>You missed your call</b><span>Your number was called at ${time(t.lastCallAt || t.calledAt)}. Please talk to reception to get back in line.</span></div>`;
    } else {
      body = `<div class="end-note">${icon('x')}<b>Token cancelled</b><span>You can take a new token any time.</span></div>`;
    }
    return `<section class="ticket ${t.status === 'called' ? 'is-called' : ''}" aria-live="polite">
      <div class="ticket-top"><span>Your token</span>${statusChip(t.status)}</div>
      <div class="ticket-no" id="my-token">${tokenCode(t)}</div>
      <div class="ticket-doc">${esc(t.name)}</div>
      <div class="ticket-room">${icon('door')}${esc(d?.name || '')} · ${esc(d?.room || '')}</div>
      <div class="ticket-cut" aria-hidden="true"></div>
      ${body}
      <p class="fee">${fee}</p>
    </section>`;
  }

  function render() {
    const s = getState();
    const t = token(s);
    if (!t) {
      root.innerHTML = `<div class="phone-page"><div class="card empty-state">${icon('ticket', 'big')}<h2>No token on this phone</h2><p>Take a token to see your place in line here.</p><a class="btn primary" href="#/take">Take a token</a></div></div>`;
      return;
    }
    root.innerHTML = `<div class="phone-page">
      <div id="ticket">${ticket(s, t)}</div>
      <div class="card tools">
        <button type="button" class="btn ${soundReady() ? 'on' : ''}" id="sound-alert" aria-pressed="${soundReady()}">${icon(soundReady() ? 'bell' : 'mute')}<span>${soundReady() ? 'Sound alert is on' : 'Turn on sound alert'}</span></button>
        <button type="button" class="btn ghost" id="cancel-token" ${t.status === 'waiting' ? '' : 'hidden'}>${icon('x')}Cancel my token</button>
        <a class="btn ghost" href="#/take">${icon('plus')}Take another token</a>
      </div>
      <div id="mine">${mineList(s, t.id)}</div>
      <p class="fine center">Keep this page open. It updates by itself.</p>
    </div>`;
    root.querySelector('#sound-alert').addEventListener('click', (e) => {
      if (unlockSound()) {
        chime();
        const b = e.currentTarget;
        b.classList.add('on');
        b.setAttribute('aria-pressed', 'true');
        b.innerHTML = `${icon('bell')}<span>Sound alert is on</span>`;
        toast('You will hear a chime when it is your turn');
      }
    });
    root.querySelector('#cancel-token').addEventListener('click', () => {
      if (confirm('Cancel this token? You will lose your place in line.')) { cancelToken(id); toast('Token cancelled'); }
    });
  }

  return {
    mount(el, p) {
      root = el;
      const mine = myTokensToday(getState());
      id = p.t || mine[0]?.id || '';
      seenCall = token(getState())?.lastCallAt || 0;
      render();
    },
    update() {
      const s = getState();
      const t = token(s);
      if (!t || !root.querySelector('#ticket')) { render(); return; }
      root.querySelector('#ticket').innerHTML = ticket(s, t);
      root.querySelector('#cancel-token').hidden = t.status !== 'waiting';
      root.querySelector('#mine').innerHTML = mineList(s, t.id);
      if (t.status === 'called' && (t.lastCallAt || 0) > seenCall) {
        seenCall = t.lastCallAt;
        if (soundReady()) chime();
        if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate([300, 120, 300]);
        document.title = `Your turn: ${tokenCode(t)}`;
      }
    },
  };
}
