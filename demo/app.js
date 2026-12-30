// Router and top bar. Each screen has mount(main, params) and update().
import { getState, subscribe, resetDemo } from './store.js';
import { params, toast } from './ui.js';
import * as patient from './screen-patient.js';
import * as reception from './screen-reception.js';
import * as doctor from './screen-doctor.js';
import * as tv from './screen-tv.js';
import * as owner from './screen-owner.js';
import * as settings from './screen-settings.js';

const SCREENS = {
  take: { nav: 'take', title: 'Take a token', make: patient.takeScreen },
  my: { nav: 'take', title: 'Your token', make: patient.myScreen },
  reception: { nav: 'reception', title: 'Reception', make: reception.screen },
  doctor: { nav: 'doctor', title: 'Doctor', make: doctor.screen },
  tv: { nav: 'tv', title: 'Waiting room TV', make: tv.screen },
  owner: { nav: 'owner', title: 'Owner report', make: owner.screen },
  settings: { nav: 'settings', title: 'Settings', make: settings.screen },
};

const main = document.getElementById('main');
let current = null;
let currentKey = '';

function route() {
  const name = (location.hash.replace(/^#\/?/, '').split('?')[0] || 'take').split('/')[0];
  const entry = SCREENS[name] || SCREENS.take;
  const key = location.hash;
  if (key === currentKey && current) return;
  currentKey = key;
  if (current?.unmount) current.unmount();
  current = entry.make();
  document.body.dataset.screen = name in SCREENS ? name : 'take';
  document.title = `${entry.title} | ${getState().settings.clinicName}`;
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === entry.nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.getElementById('toast')?.classList.remove('show');
  main.innerHTML = '';
  current.mount(main, params());
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
subscribe(() => current?.update());
setInterval(() => current?.update({ tick: true }), 15000);

document.getElementById('reset-demo').addEventListener('click', () => {
  if (!confirm('Reset the demo? This puts back the sample data on this browser.')) return;
  resetDemo();
  currentKey = '';
  route();
  toast('Sample data restored');
});

route();
