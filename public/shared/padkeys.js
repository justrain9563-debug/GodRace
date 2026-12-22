// ============================================================================
// shared/padkeys.js — menus by controller, for every Coop Couch game.
//   PadKeys   on-screen keyboard for text boxes (names, room codes, chat)
//   PadFocus  moves a visible highlight around any panel and presses things
// Plain script on purpose: ES modules can `import` it for its side effect and
// older pages can load it with a <script> tag.
// ============================================================================
(() => {
  if (window.PadKeys) return;
  const css = document.createElement('style');
  css.textContent = `
  #padkeys{position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;padding:3vh 2vw;background:rgba(0,0,0,.62);font-family:system-ui,sans-serif}
  #padkeys[hidden]{display:none!important}
  #padkeys .pk{width:min(860px,96vw);background:#17130f;border:2px solid #6b5636;border-radius:14px;padding:16px 18px 12px;box-shadow:0 20px 60px #000}
  #padkeys .pk-t{color:#d8c6a0;font-size:15px;margin:0 0 6px}
  #padkeys .pk-v{min-height:46px;background:#0b0907;border-radius:8px;border:1px solid #4a3c26;color:#fff;font:600 26px/46px ui-monospace,Consolas,monospace;letter-spacing:.08em;padding:0 14px;margin-bottom:12px;overflow:hidden;white-space:pre}
  #padkeys .pk-v i{display:inline-block;width:2px;height:28px;background:#ffcf6a;vertical-align:middle;margin-left:2px}
  #padkeys .pk-r{display:grid;grid-template-columns:repeat(10,1fr);gap:7px;margin-bottom:7px}
  #padkeys button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;padding:12px 0;border-radius:8px;background:#2b231a;color:#f3e8d2;font:600 20px system-ui,sans-serif}
  #padkeys .pk-r.w{grid-template-columns:2fr 5fr 3fr}
  #padkeys button.go{background:#8a3a1c}
  #padkeys button.on{background:#ffcf6a;color:#1a1208;box-shadow:0 0 0 3px #fff}
  #padkeys .pk-h{color:#a8987a;font-size:13px;margin:4px 0 0}
  .pad-focus{outline:3px solid #ffcf6a!important;outline-offset:3px;box-shadow:0 0 0 6px rgba(255,207,106,.22)!important;border-radius:6px}`;
  document.head.appendChild(css);

  const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', "ZXCVBNM.!'"].map((r) => [...r]);
  const LAST = [['DEL', '⌫ Delete (X)'], [' ', 'Space'], ['OK', 'Done (Start)']];
  const PK = {
    open_: false, el: null, input: null, r: 1, c: 0, val: '',
    get isOpen() { return this.open_; },
    build() {
      const d = document.createElement('div'); d.id = 'padkeys'; d.hidden = true;
      d.innerHTML = `<div class="pk"><p class="pk-t"></p><div class="pk-v"></div>${ROWS.map((r, i) => `<div class="pk-r">${r.map((k, j) => `<button data-r="${i}" data-c="${j}">${k}</button>`).join('')}</div>`).join('')}<div class="pk-r w">${LAST.map(([k, t], j) => `<button data-r="4" data-c="${j}" class="${k === 'OK' ? 'go' : ''}">${t}</button>`).join('')}</div><p class="pk-h">D-pad or stick moves · A types · X deletes · B closes · Start is done</p></div>`;
      d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; this.r = +b.dataset.r; this.c = +b.dataset.c; this.press(); });
      document.body.appendChild(d); this.el = d;
    },
    /** Open for a text <input>. */
    open(input) {
      if (!this.el) this.build();
      this.input = input; this.id = input.id; this.val = input.value; this.r = 1; this.c = 0; this.open_ = true;
      this.el.querySelector('.pk-t').textContent = input.getAttribute('aria-label') || input.placeholder || 'Type here';
      this.el.hidden = false; this.draw();
    },
    draw() {
      const v = this.el.querySelector('.pk-v'); v.textContent = this.val; v.appendChild(document.createElement('i'));
      this.el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.r === this.r && +b.dataset.c === this.c));
    },
    target() { return (this.id && document.getElementById(this.id)) || this.input; }, // the page may have redrawn the box
    set(v) {
      const t = this.target(); const max = t.maxLength > 0 ? t.maxLength : 99;
      this.val = v.slice(0, max); t.value = this.val; t.dispatchEvent(new Event('input', { bubbles: true })); this.draw();
    },
    move(dx, dy) {
      const wide = this.r === 4;
      if (dy) {
        const nr = (this.r + dy + 5) % 5;
        if (nr === 4 && !wide) this.c = this.c < 2 ? 0 : this.c < 7 ? 1 : 2;
        else if (wide && nr !== 4) this.c = [0, 4, 8][this.c];
        this.r = nr;
      }
      if (dx) { const n = this.r === 4 ? 3 : 10; this.c = (this.c + dx + n) % n; }
      this.draw();
    },
    press() {
      const k = this.r === 4 ? LAST[this.c][0] : ROWS[this.r][this.c];
      if (k === 'DEL') this.del(); else if (k === 'OK') this.done(); else this.set(this.val + k);
    },
    del() { this.set(this.val.slice(0, -1)); },
    close() {
      this.open_ = false; this.el.hidden = true;
      const t = this.target(); if (t) { t.dispatchEvent(new Event('change', { bubbles: true })); if (t.isConnected) t.focus({ preventScroll: true }); }
    },
    done() {
      const t = this.target(); this.close();
      const go = t && t.dataset.enter && document.getElementById(t.dataset.enter); if (go) go.click();
    },
    /** press(i) = "button i went down this frame". Returns true while the keyboard owns the controller. */
    pad(dir, press) {
      if (!this.open_) return false;
      if (dir) this.move(dir[0], dir[1]);
      if (press(0)) this.press(); else if (press(2)) this.del(); else if (press(9)) this.done(); else if (press(1)) this.close();
      return true;
    },
  };

  /** Turns held D-pad / stick input into single steps with auto-repeat. */
  function stepper() {
    let key = '', t = 0;
    return (b, x, y, dt) => {
      let d = null;
      if (b[14] || x < -0.55) d = [-1, 0]; else if (b[15] || x > 0.55) d = [1, 0];
      else if (b[12] || y < -0.55) d = [0, -1]; else if (b[13] || y > 0.55) d = [0, 1];
      if (!d) { key = ''; return null; }
      const k = d.join(); t -= dt;
      if (k !== key) { key = k; t = 0.38; return d; }
      if (t <= 0) { t = 0.12; return d; }
      return null;
    };
  }

  const shown = (e) => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const PF = {
    cur: null, panel: null,
    list(p) { return [...p.querySelectorAll('button,a[href],input,select')].filter(shown); },
    /** What to outline: tiny radios and checkboxes highlight their whole label. */
    skin(e) { return (/^(radio|checkbox|range)$/.test(e.type || '') && e.closest('label')) || e; },
    focus(e) {
      if (this.cur) this.skin(this.cur).classList.remove('pad-focus');
      this.cur = e || null; if (!e) return;
      this.skin(e).classList.add('pad-focus'); e.focus({ preventScroll: true });
      this.skin(e).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    clear() { this.focus(null); this.panel = null; },
    /** Make sure something sensible is highlighted in this panel. */
    enter(panel, first) {
      const L = this.list(panel);
      if (this.panel === panel && L.includes(this.cur)) return L;
      this.panel = panel; const f = first && L.includes(first) ? first : L.find((e) => e.classList.contains('primary')) || L[0];
      this.focus(f || null); return L;
    },
    move(L, dx, dy) {
      const c = (e) => { const r = this.skin(e).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
      const a = c(this.cur); let best = null, bs = 1e9;
      for (const e of L) {
        if (e === this.cur) continue;
        const o = c(e), fwd = (o.x - a.x) * dx + (o.y - a.y) * dy; if (fwd < 6) continue;
        // sideways gap between the two boxes: zero when they overlap on the other axis
        const gap = dx ? Math.max(0, o.t - a.b, a.t - o.b) : Math.max(0, o.l - a.r, a.l - o.r);
        if (dx && gap > 0 && gap > fwd) continue;
        const s = fwd + gap * 3 + (dx ? Math.abs(o.y - a.y) : Math.abs(o.x - a.x)) * 0.15;
        if (s < bs) { bs = s; best = e; }
      }
      if (!best && dy) best = dy > 0 ? L[0] : L[L.length - 1]; // wrap top/bottom
      if (best) this.focus(best);
      return !!best;
    },
    slide(e, d) { const st = +e.step || 1, v = +e.value; e.value = v + d * st; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); },
    press() {
      const e = this.cur; if (!e) return;
      if (e.type === 'text' || e.tagName === 'INPUT' && !/^(radio|checkbox|range|button|submit)$/.test(e.type)) return PK.open(e);
      if (e.type === 'range') return;
      if (e.type === 'radio') { if (!e.checked) { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      e.click();
    },
    /** One frame of menu control. Returns 'back' when B was pressed, so the game decides what that means. */
    frame(panel, dir, press, first) {
      if (PK.pad(dir, press)) return 'keys';
      const L = this.enter(panel, first); if (!L.length) return press(1) ? 'back' : '';
      if (dir) {
        if (dir[0] && this.cur.type === 'range') this.slide(this.cur, dir[0]);
        else this.move(L, dir[0], dir[1]);
      }
      if (press(0)) this.press();
      return press(1) ? 'back' : '';
    },
    /** Right stick scrolls whatever long text the panel holds. */
    scroll(panel, y, dt) {
      if (Math.abs(y) < 0.2) return;
      const els = [panel, ...panel.querySelectorAll('*')];
      const e = els.find((q) => q.scrollHeight > q.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(q).overflowY));
      if (e) e.scrollTop += y * dt * 900;
    },
  };
  // using the mouse hides the controller highlight
  addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6 && PF.cur && !PK.isOpen) PF.clear(); });
  window.PadKeys = PK; window.PadFocus = PF; window.padStepper = stepper;
})();
