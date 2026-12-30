// Queue rules: who is called next. Pure functions, no screen code.
import { GROUPS } from './data.js';

export const dateKey = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const todayKey = () => dateKey(Date.now());

export const groupLabel = (id) => GROUPS[id]?.label || GROUPS.standard.label;

// The groups that count as priority under the current rules, in their order.
export function priorityGroups(rules) {
  if (rules.mode === 'arrival') return [];
  return rules.groups.filter((g) => g.on && !(g.id === 'emergency' && rules.emergencyFirst)).map((g) => g.id);
}
const emergencyFirst = (rules) => rules.emergencyFirst && rules.groups.some((g) => g.id === 'emergency' && g.on);

// How many priority patients this doctor has called in a row today (emergencies do not count).
export function priorityStreak(tokens, doctorId, date) {
  const called = tokens
    .filter((t) => t.doctorId === doctorId && t.date === date && t.calledAt)
    .sort((a, b) => b.calledAt - a.calledAt);
  let streak = 0;
  for (const t of called) {
    if (t.callWhy === 'emergency') continue;
    if (t.callWhy === 'priority') streak++;
    else break;
  }
  return streak;
}

// The waiting line for one doctor in the order they will be called, with the reason for each place.
// waitingList lets the seed reuse the same rules while it simulates a day.
export function orderQueue(rules, tokens, doctorId, date, waitingList, startStreak) {
  const pool = (waitingList || tokens.filter((t) => t.doctorId === doctorId && t.date === date && t.status === 'waiting'))
    .slice()
    .sort((a, b) => a.queuedAt - b.queuedAt);
  const pri = priorityGroups(rules);
  const rank = (t) => { const i = pri.indexOf(t.group); return i < 0 ? Infinity : i; };
  const fair = Number(rules.fairEvery) || 0;
  let streak = startStreak ?? priorityStreak(tokens, doctorId, date);
  const out = [];
  while (pool.length) {
    let pick, why;
    const emergency = emergencyFirst(rules) ? pool.find((t) => t.group === 'emergency') : null;
    if (emergency) { pick = emergency; why = 'emergency'; }
    else {
      const priority = pool.filter((t) => rank(t) < Infinity).sort((a, b) => rank(a) - rank(b) || a.queuedAt - b.queuedAt)[0];
      const standard = pool.find((t) => rank(t) === Infinity);
      if (priority && standard && fair > 0 && streak >= fair) { pick = standard; why = 'fair'; streak = 0; }
      else if (priority) { pick = priority; why = 'priority'; streak++; }
      else { pick = standard; why = 'arrival'; streak = 0; }
    }
    pool.splice(pool.indexOf(pick), 1);
    out.push({ t: pick, why });
  }
  return out;
}

export function whyText(entry) {
  if (entry.why === 'emergency') return 'Emergency first';
  if (entry.why === 'priority') return 'Priority: ' + groupLabel(entry.t.group);
  if (entry.why === 'fair') return 'Fair turn after priority patients';
  return 'In arrival order';
}

// Average visit length in minutes for a doctor today, or the doctor's set minutes when there is too little data.
export function visitMinutes(state, doctorId, date) {
  const done = state.tokens.filter((t) => t.doctorId === doctorId && t.date === date && t.status === 'done' && t.calledAt && t.doneAt);
  const doctor = state.doctors.find((d) => d.id === doctorId);
  if (done.length < 3) return doctor ? Number(doctor.minutes) || 10 : 10;
  return done.reduce((n, t) => n + (t.doneAt - t.calledAt), 0) / done.length / 60000;
}

export function inRoom(state, doctorId, date) {
  return state.tokens.filter((t) => t.doctorId === doctorId && t.date === date && t.status === 'called').sort((a, b) => b.calledAt - a.calledAt)[0] || null;
}

// Place in line (0 = next) and an estimate in minutes for a waiting token.
export function placeOf(state, token, now = Date.now()) {
  const line = orderQueue(state.settings.rules, state.tokens, token.doctorId, token.date);
  const ahead = line.findIndex((e) => e.t.id === token.id);
  const per = visitMinutes(state, token.doctorId, token.date);
  const current = inRoom(state, token.doctorId, token.date);
  const left = current ? Math.max(1, per - (now - current.calledAt) / 60000) : 0;
  return { ahead, minutes: Math.round(ahead * per + left), line };
}

export const tokenCode = (t) => `${t.prefix}-${t.number}`;
