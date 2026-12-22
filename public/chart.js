// ============================================================================
// chart.js — tiny dependency-free canvas line chart for the end-of-match screen.
// One y-axis per chart (different measures go in separate charts), fixed series
// colour order, 2px lines, legend + end labels, crosshair tooltip on hover.
// Palette validated (dark, surface #15181a): all checks pass.
// ============================================================================
export const SERIES_COLORS = ['#338ced', '#e76624', '#00a888'];
const SURFACE = '#15181a';
const TEXT = '#efefef';
const TEXT2 = '#9c9c9c';
const GRID = 'rgba(255,255,255,0.08)';

function niceStep(range, ticks) {
  const raw = range / Math.max(1, ticks);
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{name:string, points:[number,number][], color?:string}[]} series  same unit on every series
 * @param {{title?:string, xLabel?:string, xFormat?:(v:number)=>string, yFormat?:(v:number)=>string, height?:number}} opts
 */
export function drawLineChart(canvas, series, opts = {}) {
  const xf = opts.xFormat || ((v) => String(v));
  const yf = opts.yFormat || ((v) => String(Math.round(v)));
  const list = series.filter((s) => s.points && s.points.length).slice(0, SERIES_COLORS.length)
    .map((s, i) => ({ ...s, color: s.color || SERIES_COLORS[i] }));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = canvas.clientWidth || canvas.parentElement?.clientWidth || 560;
  const H = opts.height || 200;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.height = `${H}px`;
  const ctx = canvas.getContext('2d');

  let x0 = Infinity, x1 = -Infinity, y1 = 0;
  for (const s of list) for (const [x, y] of s.points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (!list.length || !Number.isFinite(x0)) { x0 = 0; x1 = 1; }
  if (x1 === x0) x1 = x0 + 1;
  const step = niceStep(y1 || 1, 4);
  const yMax = Math.max(step, Math.ceil((y1 || 1) / step) * step);

  const legendH = list.length >= 2 ? 18 : 0;
  const pad = { l: 46, r: 92, t: 26 + legendH, b: 26 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const X = (v) => pad.l + ((v - x0) / (x1 - x0)) * pw;
  const Y = (v) => pad.t + ph - (v / yMax) * ph;

  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${opts.title || 'Chart'}: ${list.map((s) => `${s.name} ends at ${yf(s.points[s.points.length - 1][1])}`).join('; ')}`);

  function render(hoverX = null) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = SURFACE; ctx.fillRect(0, 0, W, H);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = TEXT; ctx.textBaseline = 'alphabetic';
    if (opts.title) ctx.fillText(opts.title, pad.l, 16);
    // legend
    if (legendH) {
      let lx = pad.l;
      ctx.font = '11px system-ui, sans-serif';
      for (const s of list) {
        ctx.fillStyle = s.color; ctx.fillRect(lx, 23, 14, 3);
        ctx.fillStyle = TEXT2; ctx.fillText(s.name, lx + 19, 28);
        lx += 19 + ctx.measureText(s.name).width + 16;
      }
    }
    // grid + y ticks (recessive)
    ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let v = 0; v <= yMax + 1e-9; v += step) {
      ctx.strokeStyle = GRID; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, Math.round(Y(v)) + 0.5); ctx.lineTo(pad.l + pw, Math.round(Y(v)) + 0.5); ctx.stroke();
      ctx.fillStyle = TEXT2; ctx.fillText(yf(v), pad.l - 6, Y(v));
    }
    // x ticks
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const xs = niceStep(x1 - x0, 5);
    for (let v = Math.ceil(x0 / xs) * xs; v <= x1 + 1e-9; v += xs) { ctx.fillStyle = TEXT2; ctx.fillText(xf(v), X(v), pad.t + ph + 6); }
    // lines
    for (const s of list) {
      ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
    }
    // end labels (text ink, colour dot carries identity); nudge apart if they collide
    const ends = list.map((s) => { const p = s.points[s.points.length - 1]; return { s, x: X(p[0]), y: Y(p[1]), v: p[1] }; }).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '11px system-ui, sans-serif';
    for (const e of ends) {
      const p = e.s.points[e.s.points.length - 1];
      ctx.fillStyle = SURFACE; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.s.color; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = TEXT; ctx.fillText(yf(e.v), e.x + 9, e.y);
    }
    // crosshair + tooltip
    if (hoverX !== null) {
      const xv = x0 + ((hoverX - pad.l) / pw) * (x1 - x0);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.round(hoverX) + 0.5, pad.t); ctx.lineTo(Math.round(hoverX) + 0.5, pad.t + ph); ctx.stroke();
      const rows = list.map((s) => {
        let best = s.points[0];
        for (const p of s.points) if (Math.abs(p[0] - xv) < Math.abs(best[0] - xv)) best = p;
        ctx.fillStyle = SURFACE; ctx.beginPath(); ctx.arc(X(best[0]), Y(best[1]), 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(X(best[0]), Y(best[1]), 4, 0, Math.PI * 2); ctx.fill();
        return { s, p: best };
      });
      ctx.font = '11px system-ui, sans-serif';
      const lines = [xf(rows[0].p[0]), ...rows.map((r) => `${r.s.name}: ${yf(r.p[1])}`)];
      const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 26;
      const th = lines.length * 15 + 8;
      let tx = hoverX + 12; if (tx + tw > W - 4) tx = hoverX - 12 - tw;
      const ty = pad.t + 4;
      ctx.fillStyle = 'rgba(10,12,13,0.94)'; ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, tw, th, 6) : ctx.rect(tx, ty, tw, th); ctx.fill(); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      lines.forEach((l, i) => {
        const yy = ty + 11 + i * 15;
        if (i) { ctx.fillStyle = rows[i - 1].s.color; ctx.fillRect(tx + 8, yy - 1.5, 9, 3); }
        ctx.fillStyle = i ? TEXT : TEXT2; ctx.fillText(l, tx + (i ? 22 : 8), yy);
      });
    }
  }
  render();
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left;
    render(mx >= pad.l - 10 && mx <= pad.l + pw + 10 ? Math.max(pad.l, Math.min(pad.l + pw, mx)) : null);
  };
  canvas.onmouseleave = () => render(null);
}
