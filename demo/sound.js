// Chime and spoken call-outs. Browsers only allow sound after a tap, so each screen asks first.
let ctx = null;

export const soundReady = () => !!ctx && ctx.state === 'running';

// Call from a click handler.
export function unlockSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  } catch {
    return false;
  }
}

// Two soft notes, like a reception bell.
export function chime() {
  if (!ctx) return;
  const now = ctx.currentTime;
  [[880, 0], [660, 0.32]].forEach(([freq, at]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(0.35, now + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.9);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + at);
    osc.stop(now + at + 1);
  });
}

// "A-12" is read as "A 12" so the voice says the letter and the number clearly.
export function speak(text, times = 1) {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    for (let i = 0; i < times; i++) {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.9;
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    }
  } catch { /* speech is optional */ }
}

export const spokenToken = (code) => code.replace('-', ' ');
