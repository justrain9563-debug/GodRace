// ============================================================================
// shared/pads.js — controller helpers shared by the hub and every game.
//   * listPads()          connected controllers (standard mapping)
//   * PAD_BUTTONS         names for the 17 standard buttons
//   * drawPadSvg(el)      live controller diagram that lights up what you press
//   * loadSetup()/saveSetup()  the hub's player → device assignments
// ============================================================================

export const PAD_BUTTONS = [
  'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L-Stick', 'R-Stick', 'D-Up', 'D-Down', 'D-Left', 'D-Right', 'Home',
];
export const SETUP_KEY = 'arcade_setup';

export function listPads() {
  let raw = [];
  try { raw = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { raw = []; }
  return raw.filter((p) => p && p.connected);
}
export function padByIndex(i) { return listPads().find((p) => p.index === i) || null; }
/** Friendly name: strips vendor/product ids from the browser's id string. */
export function padName(p) {
  if (!p) return 'Controller';
  const id = p.id.replace(/\(.*?Vendor.*?\)/i, '').replace(/STANDARD GAMEPAD/i, '').trim();
  if (/xbox|xinput/i.test(p.id)) return 'Xbox controller';
  if (/054c|dualsense|dualshock|playstation/i.test(p.id)) return 'PlayStation controller';
  if (/057e|switch|pro controller/i.test(p.id)) return 'Switch Pro controller';
  return id.slice(0, 32) || 'Controller';
}

export function loadSetup() {
  try {
    const s = JSON.parse(localStorage.getItem(SETUP_KEY) || 'null');
    if (s && Array.isArray(s.players) && s.players.length) return s;
  } catch { /* ignore */ }
  return { players: [{ device: 'kbm' }] };
}
export function saveSetup(s) { localStorage.setItem(SETUP_KEY, JSON.stringify(s)); }

// --------------------------------------------------------------------------------------------
// Live controller diagram
// --------------------------------------------------------------------------------------------
const SVG = `
<svg viewBox="0 0 320 200" class="padsvg" aria-hidden="true">
  <path class="shell" d="M70 40 Q160 22 250 40 Q300 50 310 120 Q318 182 270 186 Q240 188 214 150 L106 150 Q80 188 50 186 Q2 182 10 120 Q20 50 70 40Z"/>
  <rect class="b" data-b="6" x="52" y="6" width="46" height="18" rx="6"/><text x="75" y="19">LT</text>
  <rect class="b" data-b="7" x="222" y="6" width="46" height="18" rx="6"/><text x="245" y="19">RT</text>
  <rect class="b" data-b="4" x="50" y="28" width="52" height="12" rx="5"/><text x="76" y="37" class="sm">LB</text>
  <rect class="b" data-b="5" x="218" y="28" width="52" height="12" rx="5"/><text x="244" y="37" class="sm">RB</text>
  <circle class="b well" data-b="10" cx="84" cy="80" r="24"/><circle class="knob" data-s="0" cx="84" cy="80" r="13"/>
  <circle class="b well" data-b="11" cx="200" cy="128" r="24"/><circle class="knob" data-s="1" cx="200" cy="128" r="13"/>
  <rect class="b" data-b="12" x="112" y="104" width="16" height="18" rx="3"/>
  <rect class="b" data-b="13" x="112" y="138" width="16" height="18" rx="3"/>
  <rect class="b" data-b="14" x="94" y="122" width="18" height="16" rx="3"/>
  <rect class="b" data-b="15" x="128" y="122" width="18" height="16" rx="3"/>
  <circle class="b face a" data-b="0" cx="246" cy="98" r="11"/><text x="246" y="102">A</text>
  <circle class="b face bb" data-b="1" cx="268" cy="76" r="11"/><text x="268" y="80">B</text>
  <circle class="b face x" data-b="2" cx="224" cy="76" r="11"/><text x="224" y="80">X</text>
  <circle class="b face y" data-b="3" cx="246" cy="54" r="11"/><text x="246" y="58">Y</text>
  <rect class="b" data-b="8" x="132" y="60" width="18" height="10" rx="4"/><text x="141" y="84" class="sm">BACK</text>
  <rect class="b" data-b="9" x="170" y="60" width="18" height="10" rx="4"/><text x="179" y="84" class="sm">START</text>
  <circle class="b" data-b="16" cx="160" cy="44" r="8"/>
</svg>`;

/**
 * Renders a controller diagram into `host` and keeps it live for the controller at `getIndex()`.
 * Returns { stop(), last } where last is the name of the most recently pressed button.
 */
export function drawPadSvg(host, getIndex) {
  host.innerHTML = SVG + '<div class="padlast">Press any button…</div>';
  const btns = [...host.querySelectorAll('[data-b]')];
  const knobs = [...host.querySelectorAll('.knob')];
  const lastEl = host.querySelector('.padlast');
  const prev = [];
  const api = { last: null, raf: 0, stop() { cancelAnimationFrame(api.raf); } };
  const tick = () => {
    api.raf = requestAnimationFrame(tick);
    const p = padByIndex(getIndex());
    host.classList.toggle('off', !p);
    if (!p) return;
    p.buttons.forEach((b, i) => {
      const on = b.pressed || b.value > 0.4;
      for (const el of btns) if (Number(el.dataset.b) === i) el.classList.toggle('on', on);
      if (on && !prev[i] && PAD_BUTTONS[i]) { api.last = PAD_BUTTONS[i]; lastEl.textContent = `Pressed: ${PAD_BUTTONS[i]}`; }
      prev[i] = on;
    });
    const ax = (i) => (Math.abs(p.axes[i] || 0) < 0.12 ? 0 : p.axes[i]);
    const sticks = [[ax(0), ax(1)], [ax(2), ax(3)]];
    knobs.forEach((k) => {
      const [x, y] = sticks[Number(k.dataset.s)];
      k.setAttribute('transform', `translate(${x * 9} ${y * 9})`);
      k.classList.toggle('on', Math.hypot(x, y) > 0.3);
    });
  };
  tick();
  return api;
}
