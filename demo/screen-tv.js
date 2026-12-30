// Waiting room TV: the number in each room, who is next, and a spoken call-out when a number is called.
// It shows token numbers only, never patient names.
import { getState } from './store.js';
import { orderQueue, inRoom, todayKey, tokenCode } from './queue.js';
import { esc, $, icon, time, dayName, plural } from './ui.js';
import { unlockSound, soundReady, chime, speak, spokenToken } from './sound.js';
import { qrSvg } from './qr.js';

export function screen() {
  let root;
  let lastSeen = 0;
  let clock = 0;
  let sound = 'off'; // off (not allowed yet), on, muted
  const queue = [];
  let showing = false;
  const flashing = new Set();

  function rooms(s) {
    const today = todayKey();
    const active = s.doctors.filter((d) => d.active);
    if (!active.length) return `<div class="tv-empty">No doctor is in today.</div>`;
    return active.map((d) => {
      const now = inRoom(s, d.id, today);
      const line = orderQueue(s.settings.rules, s.tokens, d.id, today);
      return `<section class="tv-room ${flashing.has(d.id) ? 'just-called' : ''}" aria-label="${esc(d.room)}">
        <div class="tv-room-head"><span class="tv-roomname">${esc(d.room)}</span><span class="tv-doc">${esc(d.name)}<br><small>${esc(d.specialty)}</small></span></div>
        <p class="tv-label">Now calling</p>
        <div class="tv-now">${now ? tokenCode(now) : '<span class="tv-none">Room free</span>'}</div>
        <p class="tv-label">Next</p>
        <div class="tv-next">${line.length ? line.slice(0, 4).map((e) => `<span>${tokenCode(e.t)}</span>`).join('') : '<em>No one waiting</em>'}</div>
        <p class="tv-wait">${plural(line.length, 'person', 'people')} waiting</p>
      </section>`;
    }).join('');
  }

  function soundButton() {
    const label = sound === 'off' ? 'Turn on sound' : sound === 'on' ? 'Sound on' : 'Sound muted';
    return `<button type="button" class="tv-sound-btn ${sound}" id="tv-sound" role="switch" aria-checked="${sound === 'on'}">${icon(sound === 'on' ? 'speaker' : 'mute')}<span>${label}</span></button>`;
  }

  function tick() {
    const t = $('#tv-time', root);
    if (!t) return;
    t.textContent = time(Date.now());
    $('#tv-date', root).textContent = dayName(todayKey());
  }

  function announce(s, token) {
    const d = s.doctors.find((x) => x.id === token.doctorId);
    const code = tokenCode(token);
    const call = $('#tv-call', root);
    call.innerHTML = `<p>Token</p><div class="tv-call-no">${code}</div><p class="tv-call-room">Please go to <b>${esc(d?.room || '')}</b></p><p class="tv-call-doc">${esc(d?.name || '')}</p>`;
    call.hidden = false;
    flashing.add(token.doctorId);
    if (sound === 'on' && soundReady()) {
      chime();
      const text = String(s.settings.announce || 'Token {token}, please go to {room}.').replace(/\{token\}/g, spokenToken(code)).replace(/\{room\}/g, d?.room || '');
      setTimeout(() => speak(text, Math.max(1, Math.min(3, Number(s.settings.repeat) || 1))), 900);
    }
  }

  function nextCall() {
    if (showing || !queue.length) return;
    showing = true;
    const s = getState();
    const token = queue.shift();
    announce(s, token);
    $('#tv-rooms', root).innerHTML = rooms(s);
    setTimeout(() => {
      showing = false;
      flashing.delete(token.doctorId);
      const call = $('#tv-call', root);
      if (call) call.hidden = true;
      if (root.querySelector('#tv-rooms')) { $('#tv-rooms', root).innerHTML = rooms(getState()); nextCall(); }
    }, 5500);
  }

  function checkCalls(s) {
    const today = todayKey();
    const fresh = s.tokens.filter((t) => t.date === today && t.status === 'called' && (t.lastCallAt || 0) > lastSeen).sort((a, b) => a.lastCallAt - b.lastCallAt);
    for (const t of fresh) { queue.push(t); lastSeen = Math.max(lastSeen, t.lastCallAt); }
    nextCall();
  }

  return {
    mount(el) {
      root = el;
      const s = getState();
      lastSeen = Math.max(0, ...s.tokens.map((t) => t.lastCallAt || 0));
      const url = location.href.split('#')[0] + '#/take';
      root.innerHTML = `<div class="tv">
        <div class="tv-head">
          <div><p class="tv-clinic">${esc(s.settings.clinicName)}</p><p class="tv-sub">Please wait for your token number. Keep your token ready.</p></div>
          <div class="tv-clock"><span id="tv-time"></span><span id="tv-date"></span></div>
        </div>
        <div class="tv-rooms" id="tv-rooms">${rooms(s)}</div>
        <div class="tv-foot">
          <div class="tv-qr">${qrSvg(url, { label: 'QR code to take a token on your phone' })}<div><b>Take a token on your phone</b><span>Scan this code to join the line and see your place.</span></div></div>
          <p class="tv-msg">${icon('alert')}Emergency? Please tell reception now.</p>
          <div id="tv-sound-wrap">${soundButton()}</div>
        </div>
        <div class="tv-call" id="tv-call" hidden role="status" aria-live="assertive"></div>
      </div>`;
      tick();
      clock = setInterval(tick, 1000);
      $('#tv-sound-wrap', root).addEventListener('click', (e) => {
        if (!e.target.closest('#tv-sound')) return;
        if (sound === 'off') { if (unlockSound()) { sound = 'on'; chime(); } }
        else sound = sound === 'on' ? 'muted' : 'on';
        $('#tv-sound-wrap', root).innerHTML = soundButton();
        $('#tv-sound', root).focus();
      });
    },
    update() {
      const s = getState();
      $('#tv-rooms', root).innerHTML = rooms(s);
      checkCalls(s);
    },
    unmount() { clearInterval(clock); queue.length = 0; },
  };
}
