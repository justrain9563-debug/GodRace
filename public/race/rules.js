// The nine ways to win. Each map names one of these plus its own twist (see WAYS in tracks.js).
const RULES = {
  race: { id: 'race', name: 'Road Race', laps: 3, how: t => `First across the line after ${t.laps || 3} laps.` },
  sprint: { id: 'sprint', name: 'Sprint', laps: 5, how: t => `${t.laps || 5} quick laps. No time to fix a mistake.` },
  relay: { id: 'relay', name: 'Against the Clock', laps: 3, clock: 1, how: () => 'Your clock is running out. Ride through golden rings to win time back, or be sent home.' },
  hearts: { id: 'hearts', name: 'Last Legs', laps: 3, hearts: 1, how: t => `Every crash costs a heart. You have ${t.hearts || 3}. Finish with at least one.` },
  knockout: { id: 'knockout', name: 'Knockout', laps: 99, how: t => `Every ${t.every || 14} seconds, whoever is last is out. Be the one still rolling.` },
  gold: { id: 'gold', name: 'Gold Rush', laps: 3, score: 'gold', how: () => 'Most gold wins, not first home. Crashing spills your purse.' },
  joust: { id: 'joust', name: 'Joust', laps: 99, score: 'hits', time: 120, how: t => `Most hits on rivals in ${t.time || 120} seconds. Position means nothing.` },
  style: { id: 'style', name: 'Showman', laps: 99, score: 'style', time: 120, how: t => `${t.time || 120} seconds to impress. Drifts, tricks and long jumps earn points.` },
  crown: { id: 'crown', name: 'Keep the Crown', laps: 99, score: 'seconds', time: 110, how: t => `Hold the crown the longest in ${t.time || 110} seconds. Hit or barge the wearer to take it.` },
};
const ruleOf = (T, classic) => classic ? RULES.race : RULES[T.way.rule], twistOf = (T, classic) => classic ? {} : T.way.twist;
const lapsOf = (T, classic) => twistOf(T, classic).laps || ruleOf(T, classic).laps;

// 'gold', 'hits' and 'style' points. Only the owner of a cart counts its own.
function gain(k, what, n, label) { const R = race; if (!k.own || R.state !== 'race' || k.out || k.done) return; if (R.rule.score !== what) return; const v = Math.round(n * (R.twist.mult || 1)); k.score += v; if (k.me && label) hud.points(v, label); }

function compareKarts(a, b) {
  const R = race; if (a.out !== b.out) return a.out ? 1 : -1; if (a.out) return b.outT - a.outT;
  if (R.rule.score) { if (Math.round(b.score * 10) !== Math.round(a.score * 10)) return b.score - a.score; }
  if (a.done !== b.done) return a.done ? -1 : 1; if (a.done) return a.time - b.time; return b.prog + b.along / STEP - a.prog - a.along / STEP;
}
function knockOut(k) { if (k.out || k.done) return; k.out = true; k.outT = race.t; k.item = null; k.roll = 0; k.drift = 0; dust.burst(k.x, k.y + 1.5, k.z, [k.r.color, '#fff', '#5b4a44'], 40, 16, 1.2); near3(k, 'boom', .7); hud.out(k); if (k.me && race.mode !== 'attract') { k.auto = true; race.spect = true; } }

function stepRules(dt) { // host decides, everyone else just shows it
  const R = race, r = R.rule, tw = R.twist; if (R.state !== 'race' || R.mode === 'attract') return; if (R.sg) return stepSiege(dt); if (R.final) return finalStep(dt); const live = R.karts.filter(k => !k.out && !k.done);
  for (const k of live) if (k.own) {
    if (r.clock) { k.clock -= dt; for (const g of R.W.gates) { let q = k.idx - g.i; if (q < -R.P.N / 2) q += R.P.N; if (q > R.P.N / 2) q -= R.P.N; if (q >= 0 && q < 5 && k.gateI !== g.i) { k.gateI = g.i; if (Math.abs(k.d - g.d) < 4.8 && k.y < k.gy + 5) { k.clock += R.gateAdd; if (k.me) { Sound.fx('got'); hud.points('+' + R.gateAdd.toFixed(0) + 's', ''); } dust.burst(k.x, k.y + 2, k.z, ['#ffd84a', '#fff'], 14, 9, .5); } } } if (k.clock <= 0) emit({ t: 'out', id: k.id }); if (k.me && k.clock < 5 && Math.ceil(k.clock) !== k.ck) { k.ck = Math.ceil(k.clock); Sound.fx('tick', .7); } }
    if (r.score === 'seconds' && R.crown === k.id) k.score += dt * (tw.mult || 1);
  }
  if (!R.host) return;
  if (r.id === 'knockout' && R.t > R.koAt) { R.koAt = R.t + (tw.every || 14); const last = R.order.filter(k => !k.out).pop(); if (last && live.length > 1) emit({ t: 'out', id: last.id, next: R.koAt }); }
  if (r.id === 'crown') { const H = R.karts[R.crown] && R.karts.find(k => k.id === R.crown); if ((!H || H.out || H.gone) && R.t > 6) emit({ t: 'crown', id: (R.order.find(k => !k.out) || {}).id }); else if (H && R.t > (R.crownT || 0)) { const c = live.find(k => k !== H && Math.hypot(k.x - H.x, k.z - H.z) < 4.6 && Math.abs(k.y - H.y) < 3); if (c) emit({ t: 'crown', id: c.id }); } }
  let end = false; const limit = tw.time || r.time; if (limit) { R.left = limit - R.t; end = R.left <= 0; }
  if (r.id === 'knockout') end = live.length <= 1; else if (!live.length) end = true;
  if (!limit && r.id !== 'knockout') { const hum = R.karts.filter(k => k.human && !k.gone), done = R.karts.filter(k => k.done); if (hum.length && hum.every(k => k.done || k.out)) R.wait = (R.wait || 0) + dt; else if (done.length && hum.length) R.slow = (R.slow || 0) + dt; else if (!hum.length && done.length >= 3) R.wait = (R.wait || 0) + dt; if (R.wait > (hum.length ? 3.2 : 5) || R.slow > 45) end = true; }
  if (end) { emit({ t: 'end', res: results() }); }
}
function results() {
  const R = race; R.ranks.filter(k => !k.done && !k.out).forEach(k => { k.est = R.t + Math.max(.5, (R.laps * R.P.N - k.prog) * STEP / (k.top * .93)); });
  if (!R.rule.score) R.ranks.reduce((a, k) => { if (!k.done && !k.out) k.est = Math.max(k.est, a + .2); return k.out ? a : k.done ? k.time : k.est; }, 0);
  return R.ranks.map((k, i) => ({ id: k.id, racer: k.racer, name: k.name, human: !!k.human, out: !!k.out, time: k.out ? k.outT : k.done ? k.time : k.est, score: Math.round(k.score), place: i + 1, best: k.lapT.length ? Math.min(...k.lapT) : 0, kos: k.kos || 0 }));
}
const scoreText = (r, rule) => r.out ? 'Out' : rule.score === 'seconds' ? r.score + ' s' : rule.score === 'hits' ? r.score + (r.score === 1 ? ' hit' : ' hits') : rule.score === 'gold' ? r.score + ' gold' : rule.score ? r.score + ' pts' : rule.id === 'knockout' ? 'Still rolling' : fmt(r.time);
