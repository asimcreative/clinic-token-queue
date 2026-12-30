// Shared state in localStorage, with live sync between open screens (BroadcastChannel and the storage event).
import { seedState } from './data.js';
import { orderQueue, inRoom, todayKey } from './queue.js';

const KEY = 'clinic-token-queue:v1';
const MINE = 'clinic-token-queue:mine';
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('clinic-token-queue') : null;
const listeners = new Set();
let state = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.version === 1) return saved;
  } catch { /* fall through to fresh sample data */ }
  const fresh = seedState();
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}

function notify() { for (const fn of listeners) fn(state); }

function refresh() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.version === 1) { state = saved; notify(); }
  } catch { /* ignore a half-written value */ }
}

if (channel) channel.addEventListener('message', refresh);
window.addEventListener('storage', (e) => { if (e.key === KEY) refresh(); });

export const getState = () => state;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function commit(change) {
  const result = change(state);
  localStorage.setItem(KEY, JSON.stringify(state));
  if (channel) channel.postMessage({ at: Date.now() });
  notify();
  return result;
}

export function resetDemo() {
  state = seedState();
  localStorage.setItem(KEY, JSON.stringify(state));
  localStorage.removeItem(MINE);
  if (channel) channel.postMessage({ at: Date.now(), reset: true });
  notify();
}

// ---------- tokens on this phone ----------
export function myTokenIds() {
  try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch { return []; }
}
function rememberMine(id) {
  const ids = myTokenIds().filter((x) => x !== id);
  ids.push(id);
  localStorage.setItem(MINE, JSON.stringify(ids.slice(-10)));
}

// ---------- actions ----------
const byId = (s, id) => s.tokens.find((t) => t.id === id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function nextNumber(s, doctorId, date) {
  return s.tokens.filter((t) => t.doctorId === doctorId && t.date === date).reduce((n, t) => Math.max(n, t.number), 0) + 1;
}

export function addToken(fields) {
  return commit((s) => {
    const doctor = s.doctors.find((d) => d.id === fields.doctorId);
    const now = Date.now();
    const date = todayKey();
    const t = {
      id: uid(), doctorId: doctor.id, prefix: doctor.prefix, number: nextNumber(s, doctor.id, date),
      name: fields.name.trim(), phone: (fields.phone || '').trim(), visit: fields.visit || 'new', group: fields.group || 'standard',
      source: fields.source, status: 'waiting', createdAt: now, queuedAt: now, calledAt: null, lastCallAt: null, doneAt: null,
      recalls: 0, callWhy: null, fee: Number(doctor.fee) || 0, paid: fields.paid || null, date,
    };
    s.tokens.push(t);
    if (fields.source === 'phone') rememberMine(t.id);
    return t;
  });
}

export function phoneCount(s, doctorId, date) {
  return s.tokens.filter((t) => t.doctorId === doctorId && t.date === date && t.source === 'phone' && t.status !== 'cancelled').length;
}

// Finish whoever is in the room (if asked) and call the next patient by the clinic's rules.
export function callNext(doctorId, { finishCurrent = true } = {}) {
  return commit((s) => {
    const date = todayKey();
    const now = Date.now();
    const current = inRoom(s, doctorId, date);
    if (current && finishCurrent) { current.status = 'done'; current.doneAt = now; }
    const [next] = orderQueue(s.settings.rules, s.tokens, doctorId, date);
    if (!next) return null;
    next.t.status = 'called';
    next.t.calledAt = now;
    next.t.lastCallAt = now;
    next.t.callWhy = next.why;
    next.t.recalls = 0;
    return next.t;
  });
}

export function finishVisit(id) {
  commit((s) => { const t = byId(s, id); if (t && t.status === 'called') { t.status = 'done'; t.doneAt = Date.now(); } });
}

export function callAgain(id) {
  commit((s) => { const t = byId(s, id); if (t && t.status === 'called') { t.recalls++; t.lastCallAt = Date.now(); } });
}

export function markNoShow(id) {
  commit((s) => { const t = byId(s, id); if (t && t.status === 'called') { t.status = 'noshow'; t.noShowAt = Date.now(); } });
}

export function backToQueue(id) {
  commit((s) => {
    const t = byId(s, id);
    if (!t || (t.status !== 'noshow' && t.status !== 'cancelled')) return;
    t.status = 'waiting';
    t.queuedAt = s.settings.rules.noShowReturn === 'place' ? t.createdAt : Date.now();
    t.calledAt = null;
    t.lastCallAt = null;
    t.callWhy = null;
    t.returned = true;
  });
}

export function cancelToken(id) {
  commit((s) => { const t = byId(s, id); if (t && t.status === 'waiting') { t.status = 'cancelled'; t.cancelledAt = Date.now(); } });
}

export function setPaid(id, method) {
  commit((s) => { const t = byId(s, id); if (t) t.paid = method || null; });
}

export function editToken(id, fields) {
  commit((s) => {
    const t = byId(s, id);
    if (!t) return;
    if (fields.doctorId && fields.doctorId !== t.doctorId && t.status === 'waiting') {
      const doctor = s.doctors.find((d) => d.id === fields.doctorId);
      t.number = nextNumber(s, doctor.id, t.date);
      t.doctorId = doctor.id;
      t.prefix = doctor.prefix;
      t.fee = Number(doctor.fee) || 0;
    }
    for (const k of ['name', 'phone', 'visit', 'group']) if (fields[k] !== undefined) t[k] = String(fields[k]).trim();
  });
}
