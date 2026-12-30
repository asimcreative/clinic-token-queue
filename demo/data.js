// Sample data and default settings. Change the clinic, doctors, groups and rules here.
// Every name and phone number below is made up for the demo.
import { dateKey, orderQueue } from './queue.js';

export const GROUPS = {
  standard: { label: 'Standard', short: 'Standard' },
  emergency: { label: 'Emergency', short: 'Emergency' },
  senior: { label: 'Senior citizen', short: 'Senior' },
  disability: { label: 'Disability', short: 'Disability' },
  pregnant: { label: 'Pregnant', short: 'Pregnant' },
};

export const VISITS = {
  new: 'New problem',
  follow: 'Follow-up',
  reports: 'Show reports',
};

export const DEFAULT_SETTINGS = {
  clinicName: 'Sunrise Family Clinic',
  currency: 'Rs',
  phoneTokens: true,
  phonePriority: true,
  dailyLimit: 40,
  announce: 'Token {token}, please go to {room}.',
  repeat: 2,
  rules: {
    mode: 'priority', // 'priority' or 'arrival'
    emergencyFirst: true,
    fairEvery: 3, // after this many priority patients in a row, call one standard patient (0 = off)
    noShowReturn: 'end', // 'end' of the line or 'place' (their old place)
    groups: [
      { id: 'emergency', on: true },
      { id: 'senior', on: true },
      { id: 'disability', on: true },
      { id: 'pregnant', on: true },
    ],
  },
};

export const DEFAULT_DOCTORS = [
  { id: 'd1', name: 'Dr. Sana Malik', specialty: 'General physician', room: 'Room 1', prefix: 'A', fee: 1500, minutes: 10, active: true },
  { id: 'd2', name: 'Dr. Imran Haider', specialty: 'Child specialist', room: 'Room 2', prefix: 'B', fee: 2000, minutes: 12, active: true },
  { id: 'd3', name: 'Dr. Farah Siddiqui', specialty: 'Skin specialist', room: 'Room 3', prefix: 'C', fee: 2500, minutes: 14, active: true },
];

const NAMES = [
  'Ayesha Khan', 'Bilal Ahmed', 'Fatima Noor', 'Usman Tariq', 'Zainab Ali', 'Hamza Iqbal', 'Maryam Javed', 'Ali Raza',
  'Sadia Parveen', 'Kashif Mehmood', 'Nadia Hussain', 'Faisal Shah', 'Rabia Aslam', 'Tahir Abbas', 'Hira Yousaf', 'Omar Farooq',
  'Saima Akhtar', 'Junaid Aslam', 'Mehwish Anwar', 'Adnan Butt', 'Iqra Rafiq', 'Waqas Haider', 'Asma Riaz', 'Shahid Mumtaz',
  'Amna Zafar', 'Danish Ashraf', 'Rukhsana Bibi', 'Naveed Akram', 'Samina Kausar', 'Zubair Hassan', 'Lubna Naz', 'Arif Hussain',
  'Noor Fatima', 'Yasir Nawaz', 'Komal Shahzad', 'Irfan Chaudhry', 'Bushra Kamal', 'Sohail Anjum', 'Tayyaba Sultan', 'Fahad Mirza',
  'Ghazala Perveen', 'Rizwan Siddique', 'Uzma Qadir', 'Atif Rehman', 'Shazia Gul', 'Moin Ahmed', 'Anam Tahir', 'Kamran Ali',
  'Sumaira Bano', 'Haris Jamil', 'Farzana Yasmin', 'Talha Rashid', 'Kiran Aftab', 'Nabeel Sarwar', 'Aqsa Munir', 'Saad Waheed',
  'Huma Ijaz', 'Ehsan Ullah', 'Rida Fatima', 'Mubashir Hayat', 'Sobia Arshad', 'Asad Mahmood', 'Fiza Batool', 'Imtiaz Gill',
  'Nida Kashif', 'Shoaib Anwar', 'Maham Zubair', 'Jawad Karim', 'Areeba Nadeem', 'Owais Qamar', 'Tehmina Riaz', 'Zeeshan Haq',
];

// Small seeded random generator so Reset gives the same sample day every time.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN = 60000;

// Simulates one doctor's day with the real queue rules, so every time and count in the sample is consistent.
function simulateDay({ rnd, doctor, rules, date, start, end, count, now, nextPhone, names, gap = [3, 11] }) {
  const tokens = [];
  let t = start;
  for (let i = 0; i < count; i++) {
    t += Math.round((gap[0] + rnd() * (gap[1] - gap[0])) * MIN);
    if (t > end) break;
    const r = rnd();
    const group = r < 0.04 ? 'emergency' : r < 0.16 ? 'senior' : r < 0.2 ? 'disability' : r < 0.25 && doctor.id !== 'd2' ? 'pregnant' : 'standard';
    const v = rnd();
    tokens.push({
      id: `${date}-${doctor.id}-${i + 1}`,
      doctorId: doctor.id,
      prefix: doctor.prefix,
      number: 0,
      name: names(),
      phone: rnd() < 0.8 ? nextPhone() : '',
      visit: v < 0.6 ? 'new' : v < 0.85 ? 'follow' : 'reports',
      group,
      source: rnd() < 0.4 ? 'phone' : 'desk',
      status: 'waiting',
      createdAt: t,
      queuedAt: t,
      calledAt: null,
      lastCallAt: null,
      doneAt: null,
      recalls: 0,
      callWhy: null,
      fee: doctor.fee,
      paid: null,
      date,
      plan: rnd() < 0.05 ? 'noshow' : rnd() < 0.04 ? 'cancel' : 'visit',
    });
  }
  tokens.forEach((x, i) => { x.number = i + 1; });

  // Cancelled tokens leave the line a few minutes after they were taken.
  for (const x of tokens) if (x.plan === 'cancel') { x.status = 'cancelled'; x.cancelledAt = x.createdAt + Math.round((4 + rnd() * 10) * MIN); }
  const live = tokens.filter((x) => x.plan !== 'cancel');
  let free = start + 5 * MIN;
  let streak = 0;
  const pending = live.slice();
  while (pending.length) {
    const arrived = pending.filter((x) => x.createdAt <= free);
    if (!arrived.length) { free = pending[0].createdAt + MIN; continue; }
    if (free > now) break;
    const [first] = orderQueue(rules, [], doctor.id, date, arrived, streak);
    const x = first.t;
    pending.splice(pending.indexOf(x), 1);
    x.calledAt = free;
    x.lastCallAt = free;
    x.callWhy = first.why;
    if (first.why === 'priority') streak++;
    else if (first.why !== 'emergency') streak = 0;
    if (x.plan === 'noshow') {
      x.status = 'noshow';
      x.noShowAt = free + 2 * MIN;
      free += 3 * MIN;
      continue;
    }
    const visit = Math.round((doctor.minutes * 0.5 + rnd() * doctor.minutes * 0.7) * MIN);
    if (free + visit > now) { x.status = 'called'; free = Infinity; break; }
    x.status = 'done';
    x.doneAt = free + visit;
    x.paid = rnd() < 0.72 ? 'cash' : 'bank';
    free = x.doneAt + Math.round(rnd() * 2 * MIN);
  }
  for (const x of tokens) delete x.plan;
  return tokens;
}

export function seedState(now = Date.now()) {
  const rnd = random(20261230);
  let phone = 0;
  const nextPhone = () => `0300-${String(++phone).padStart(7, '0')}`;
  let n = 0;
  const names = () => NAMES[(n++ * 7) % NAMES.length];
  const settings = structuredClone(DEFAULT_SETTINGS);
  const doctors = structuredClone(DEFAULT_DOCTORS);
  const tokens = [];

  // Six earlier days (the clinic is closed on Sundays).
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  for (let back = 7; back >= 1; back--) {
    const day = new Date(midnight);
    day.setDate(day.getDate() - back);
    if (day.getDay() === 0) continue;
    const date = dateKey(day.getTime());
    const at = (h, m) => { const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); };
    const plan = [
      { doctor: doctors[0], start: at(9, 30), end: at(13, 30), count: 17 + Math.floor(rnd() * 9) },
      { doctor: doctors[1], start: at(10, 0), end: at(14, 0), count: 14 + Math.floor(rnd() * 8) },
      { doctor: doctors[2], start: at(17, 0), end: at(20, 0), count: 9 + Math.floor(rnd() * 6) },
    ];
    for (const p of plan) tokens.push(...simulateDay({ rnd, rules: settings.rules, date, now: Infinity, nextPhone, names, gap: [5, 13], ...p }));
  }

  // Today: names do not repeat within the day.
  let m = 0;
  const todayNames = () => NAMES[(m++ * 11 + 5) % NAMES.length];
  // Today: each doctor has been seeing patients for a while, one patient is in the room and a few are waiting.
  const today = dateKey(now);
  const minutesToday = (now - midnight.getTime()) / MIN;
  const span = Math.max(20, Math.min(150, minutesToday - 5));
  const waitingPlan = {
    d1: [{ group: 'standard', source: 'desk' }],
    d2: [{ group: 'standard', source: 'phone' }, { group: 'senior', source: 'desk' }, { group: 'standard', source: 'desk' }, { group: 'disability', source: 'phone' }, { group: 'standard', source: 'phone' }],
    d3: [{ group: 'pregnant', source: 'desk' }, { group: 'standard', source: 'phone' }, { group: 'standard', source: 'desk' }],
  };
  doctors.forEach((doctor, i) => {
    const start = now - (span - i * 6) * MIN;
    const sim = simulateDay({ rnd, doctor, rules: settings.rules, date: today, start, end: now - 25 * MIN, count: 30, now, nextPhone, names: todayNames, gap: [4, 12] });
    // Keep the part of the day the simulation finished; the line after it is replaced with a known waiting list.
    const kept = sim.filter((x) => x.status !== 'waiting');
    let lastArrival = Math.max(start, ...kept.map((x) => x.createdAt));
    if (!kept.some((x) => x.status === 'called')) {
      // The doctor caught up, so the next patient arrived after that and is in the room now.
      const lastFree = Math.max(start, ...kept.map((x) => x.doneAt || x.noShowAt || 0));
      const created = Math.min(now - 6 * MIN, lastArrival + 3 * MIN);
      const called = Math.min(now - MIN, Math.max(created + 2 * MIN, lastFree + MIN));
      kept.push({
        id: `${today}-${doctor.id}-r`, doctorId: doctor.id, prefix: doctor.prefix, number: 0, name: todayNames(),
        phone: nextPhone(), visit: 'new', group: 'standard', source: 'desk', status: 'called',
        createdAt: created, queuedAt: created, calledAt: called, lastCallAt: called, doneAt: null, recalls: 0, callWhy: 'arrival',
        fee: doctor.fee, paid: 'cash', date: today,
      });
      lastArrival = created;
    }
    const plan = waitingPlan[doctor.id];
    plan.forEach((w, j) => {
      const created = lastArrival + Math.round(((now - lastArrival) * (j + 1)) / (plan.length + 1));
      kept.push({
        id: `${today}-${doctor.id}-w${j + 1}`, doctorId: doctor.id, prefix: doctor.prefix, number: 0, name: todayNames(),
        phone: nextPhone(), visit: j % 3 === 1 ? 'follow' : 'new', group: w.group, source: w.source, status: 'waiting',
        createdAt: created, queuedAt: created, calledAt: null, lastCallAt: null, doneAt: null, recalls: 0, callWhy: null,
        fee: doctor.fee, paid: w.source === 'desk' ? 'cash' : null, date: today,
      });
    });
    kept.sort((a, b) => a.createdAt - b.createdAt).forEach((x, k) => { x.number = k + 1; });
    tokens.push(...kept);
  });

  return { version: 1, settings, doctors, tokens, seededAt: now };
}
