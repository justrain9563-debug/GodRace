// The shape of every map, and the path maths. No rendering here, so it can be checked from Node.
// pts: [x, z, height]. Numbers in roll, wet, open and ramps count along pts, so 3.5 is halfway from pts[3] to pts[4].
// roll: [from, to, degrees]  the road climbs the wall on the outside of the bend. 360 is a full corkscrew.
// wet:  [from, to, depth, what]  the road dives under water, lava, soup or swamp. Depth under 2 is a wade.
// hump: [from, to, height, length of one]  a row of rollers. rise makes every height bigger.
// ramps: [where, 1 = glider]
// can:  [from, to]  the road stops at a cliff. A cannon fires carts over the canyon to the far side.
// tun:  [from, to]  the road goes underground. The Hand of God cannot reach riders in there.
const ring = (cx, cz, r, a0, a1, h0, h1, n, r1 = r) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = (a0 + (a1 - a0) * u) * Math.PI / 180, q = r + (r1 - r) * u; return [cx + Math.cos(a) * q, cz + Math.sin(a) * q, h0 + (h1 - h0) * u]; });
const loopOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2));
const MAPS = {
  // a figure of eight that crosses itself on a bridge
  kingsroad: { rise: 1.25, hump: [[3.4,5.6,8],[14.6,15.6,6]], scale: 1.36, pts: [[-130,-100,3],[-60,-72,5],[0,0,3],[60,70,9],[130,100,20],[210,70,9],[235,0,22],[205,-75,14],[130,-100,24],[60,-70,24],[0,0,24],[-60,70,15],[-130,100,24],[-210,70,8],[-235,0,16],[-205,-75,4]], ramps: [[10.6,1]], roll: [[12.6,14.6,38]] },
  // along the quay, then down under the bay
  saltmarsh: { rise: 1.5, hump: [[1.6,3.4,7],[18.2,20,7]], scale: 1.22, pts: [[-200,-120,4],[-110,-140,3],[-20,-130,5],[60,-165,10],[150,-155,16],[225,-95,12],[220,-10,7],[140,25,4],[55,20,3],[-15,50,3],[-45,120,3],[10,185,4],[100,205,9],[160,260,16],[90,320,10],[-30,310,5],[-130,270,9],[-160,180,16],[-240,130,12],[-280,40,8],[-265,-60,5]], wet: [[7.2,11.2,11,'water']], roll: [[12.4,15,52]], ramps: [[17.6,1]] },
  // one hump after another
  harvest: { rise: 1.45, scale: 1.2, off: 7, pts: [[-220,-40,3],[-150,-55,4],[-90,-65,17],[-30,-70,3],[30,-65,19],[90,-55,4],[150,-40,21],[225,0,12],[250,70,20],[190,115,5],[120,85,14],[50,60,3],[10,110,12],[25,190,24],[-25,245,28],[-95,215,14],[-95,130,4],[-125,50,12],[-200,65,24],[-275,45,9],[-285,-15,5]], ramps: [], roll: [[7.2,9.6,30]], can: [[13.7,16.3]] },
  // three petals, each road passing over the next like the sails of a mill
  millers: { scale: 1, pts: loopOf(24, t => { t += 2.62; return [66 * (Math.sin(t) + 2 * Math.sin(2 * t)), 66 * (Math.cos(t) - 2 * Math.cos(2 * t)), 18.5 - 16.5 * Math.sin(3 * t)]; }), roll: [[6.5,9.5,34],[14.5,17.5,34]], ramps: [[20.4,0]] },
  // switchbacks to the summit, then one long fall
  frostpeak: { rise: 1.2, hump: [[4.2,6.4,7,100]], scale: 1.24, pts: [[-200,-205,2],[-60,-208,6],[80,-205,14],[190,-190,24],[230,-135,33],[170,-95,41],[50,-105,50],[-70,-100,58],[-140,-55,67],[-90,-10,75],[30,-12,82],[140,-12,88],[205,40,94],[140,92,92],[40,82,76],[-60,92,62],[-130,150,46],[-235,130,32],[-285,40,20],[-285,-70,9],[-260,-165,3]], roll: [[15.4,18.4,62]], ramps: [], can: [[13.1,15]], tun: [[7,8.8]] },
  // a crescent moon, with the inner edge under the ice
  fjord: { hump: [[2,4.2,8]], scale: 1.16, pts: [...ring(0,0,230,-104,104,3,3,10), [-128,186,5],[-104,138,5], ...ring(-70,0,160,52,-52,3,3,6), [-104,-138,8],[-128,-186,6]], wet: [[13,16.4,11,'water']], ramps: [[4.6,1]], roll: [[6.2,8.8,44]] },
  // a bobsleigh run
  glacier: { rise: 1.35, scale: 1.3, off: 4, pts: [[-100,-95,20],[-200,-100,32],[-275,-55,44],[-270,30,54],[-225,110,56],[-160,140,50],[-100,100,45],[-60,30,40],[0,0,35],[55,40,30],[85,115,25],[150,155,20],[220,120,15],[235,30,10],[190,-60,6],[100,-95,5],[0,-95,10]], roll: [[3.1,5.7,70],[6.4,9.2,78],[9.5,12.2,78],[12.5,14.8,60]], ramps: [[15.4,0]], tun: [[.6,2.5]] },
  // winds up round the hill, then leaves by a bridge over its own rooftops
  northlight: { scale: 1.28, pts: [...ring(0,0,235,-110,435,3,50,20,62), [-50,78,56],[-130,98,58],[-210,112,40],[-275,88,20],[-292,5,9],[-262,-105,4],[-180,-190,3]], ramps: [], can: [[21.6,23.8]] },
  // off the rim, round the pit wall, and back up through the workings
  goblin: { rise: 1.2, scale: 1.2, off: 5, pts: [[-230,-150,52],[-120,-162,52],[0,-155,50],[90,-150,34],[200,-110,14],[245,0,8],[195,95,6],[90,112,5],[30,50,9],[-20,-35,14],[-95,-75,20],[-165,-30,26],[-150,50,32],[-75,110,38],[-65,190,44],[-160,225,50],[-262,172,58],[-305,60,60],[-292,-72,55]], roll: [[4.2,7,80],[15.2,17.4,40]], ramps: [[8.5,0]], can: [[1.2,3.5]], tun: [[11.4,14]] },
  // great rollers of sand: every crest throws you
  dunes: { scale: 1.26, pts: [[-260,-120,6],[-185,-130,6],[-115,-138,30],[-45,-145,5],[30,-150,34],[105,-158,6],[190,-150,32],[278,-100,12],[275,-20,26],[195,22,5],[115,58,30],[35,100,6],[-40,150,32],[-130,190,7],[-212,168,26],[-222,90,10],[-175,30,24],[-232,-20,10],[-300,-40,5],[-322,-92,5]], ramps: [], roll: [[6.4,8.2,42]], can: [[11.1,13.3]] },
  // the road follows the spine
  bonefield: { rise: 1.6, hump: [[.8,3,7]], scale: 1.16, off: 5, pts: [[200,-155,4],[80,-158,14],[-60,-155,4],[-180,-152,14],[-255,-110,8],[-252,20,4],[-235,110,10],[-185,140,16],[-140,100,9],[-128,5,3],[-112,-52,5],[-70,-52,8],[-50,5,12],[-45,90,20],[0,140,26],[45,90,18],[50,5,8],[70,-52,4],[114,-52,6],[136,5,12],[140,90,20],[190,140,26],[248,90,16],[264,-30,8],[255,-115,4]], roll: [[5.8,8.6,56],[13.2,15.8,64],[20.2,22.6,56]], ramps: [[2.5,0]] },
  // claws, and two dives through the molten lake
  dragonmaw: { hump: [[10.2,11.6,8]], scale: 1.2, pts: [[-40,-195,12],[60,-200,12],[165,-172,20],[240,-100,28],[222,-10,26],[150,15,16],[92,-45,6],[28,-72,5],[-12,-5,5],[35,75,5],[115,95,7],[190,155,20],[130,230,32],[30,225,30],[-35,160,22],[-75,70,12],[-140,40,8],[-195,90,5],[-195,165,5],[-265,185,10],[-300,90,18],[-292,-10,24],[-235,-85,18],[-190,-160,12],[-120,-195,11]], wet: [[6.2,10,10,'lava'],[16.4,18.7,1.1,'lava']], roll: [[2.4,4.6,68],[19.6,22.2,60]], ramps: [], can: [[12.1,14]] },
  // a tangle of lanes
  gravewood: { rise: 1.5, hump: [[20,23,7]], scale: 1.2, off: 6, pts: [[-200,-200,3],[-80,-205,3],[40,-200,9],[160,-205,3],[238,-155,5],[212,-90,12],[120,-100,20],[30,-112,12],[-30,-60,6],[30,-10,3],[130,-20,10],[225,5,18],[242,90,10],[160,132,3],[90,70,8],[10,75,18],[15,155,26],[-55,215,18],[-150,192,6],[-142,100,9],[-72,25,16],[-112,-55,24],[-190,-15,14],[-215,80,5],[-282,50,4],[-292,-80,4],[-272,-165,3]], ramps: [[16.5,0]], tun: [[13.5,15.5]] },
  // square passages going down, a flooded tomb at the bottom, and a stair back over the top
  crypt: { scale: 1.24, off: 4.5, pts: [[-200,200,5],[-60,202,5],[80,200,4],[195,195,3],[226,145,2],[225,0,0],[220,-150,-3],[175,-200,-5],[40,-202,-8],[-95,-200,-10],[-140,-155,-11],[-142,-20,-12],[-138,90,-12],[-95,128,-11],[30,126,-9],[125,118,-6],[148,75,-3],[145,-40,3],[125,-108,9],[70,-128,14],[-20,-118,20],[-58,-75,24],[-72,-10,25],[-125,25,24],[-190,30,17],[-260,50,11],[-285,110,7],[-262,180,5]], wet: [[10.2,13.2,10,'water']], roll: [[17.2,19.6,48]], tun: [[4.1,6.5]] },
  // a heart with a hollow in the middle
  pumpkin: { rise: 1.35, scale: 1.22, pts: [[-170,-55,10],[-125,-110,20],[-62,-168,8],[0,-212,3],[62,-168,8],[130,-100,24],[212,-15,8],[250,80,26],[208,168,10],[122,200,30],[54,152,12],[33,96,4],[0,70,3],[-33,96,6],[-54,152,14],[-122,200,30],[-208,168,10],[-250,80,24],[-215,0,8]], roll: [[6.2,8.6,46],[10.3,13.7,50]], ramps: [], can: [[14.3,16.2]] },
  // in and out of the bog, with one rickety bridge over the lot
  mire: { hump: [[21,23,6]], scale: 1.2, pts: [[-230,-135,4],[-120,-152,4],[-10,-132,4],[90,-160,3],[200,-142,3],[262,-60,4],[205,5,4],[95,0,4],[25,58,3],[65,138,3],[165,135,8],[248,172,16],[205,238,24],[85,228,26],[25,160,26],[20,60,27],[-40,-30,22],[-130,-45,13],[-190,20,4],[-150,110,3],[-200,190,3],[-282,130,4],[-292,10,4],[-290,-75,4]], wet: [[2.8,4.6,1.1,'swamp'],[7.4,9.7,9.5,'swamp'],[18.4,20.6,1.1,'swamp']] },
  // streets below, castle walls above
  banner: { hump: [[13.3,15,6]], scale: 1.2, pts: [[-60,-222,2],[60,-222,2],[178,-220,2],[215,-185,2],[215,-60,3],[180,-22,4],[60,-20,7],[22,18,9],[20,140,15],[58,180,20],[180,182,28],[216,145,31],[212,98,31],[170,70,31],[60,68,31],[-60,68,30],[-178,72,24],[-215,108,18],[-215,180,13],[-178,214,10],[-105,208,7],[-72,165,5],[-70,50,4],[-74,-60,3],[-110,-100,3],[-195,-106,2],[-238,-150,2],[-220,-208,2],[-160,-224,2]], ramps: [[15.3,1]], roll: [[9.2,11.2,55]], tun: [[23.2,25.3]] },
  // two floors: once round the cellar, once round the gallery above it
  undercroft: { hump: [[12,13.8,6]], scale: 1.2, pts: [[-130,-100,3],[0,-106,3],[130,-96,3],[192,-40,3],[172,48,3],[80,85,3],[-20,62,3],[-120,92,4],[-222,112,8],[-280,30,14],[-268,-90,20],[-185,-168,25],[-40,-178,27],[100,-172,27],[225,-130,27],[270,-20,27],[245,92,27],[140,162,26],[20,168,25],[-55,130,25],[-90,60,24],[-125,0,16],[-185,-28,9],[-205,-78,4]], roll: [[8.6,10.6,50],[14.4,16.6,60]], tun: [[3.5,5.7]] },
  // a speedway with great banked ends
  tourney: { rise: 1.5, scale: 1.12, off: 6, pts: [[-120,-130,3],[0,-133,3],...ring(160,0,130,-90,90,3,3,9),[70,128,10],[0,124,16],[-70,128,10],...ring(-160,0,130,90,270,3,3,9)], roll: [[1.6,11,52],[13.4,22.6,52]], ramps: [[12,1]] },
  // across the table, through the soup and along the dresser
  kitchen: { hump: [[.9,1.9,6]], scale: 1.26, off: 6, pts: [[-180,-172,4],[-40,-176,4],[110,-172,5],[208,-145,12],[228,-60,22],[160,-18,30],[60,-38,32],[-18,-8,32],[-12,78,24],[80,102,14],[182,70,5],[248,122,3],[212,202,3],[90,218,3],[-40,202,3],[-132,150,4],[-112,68,8],[-182,16,16],[-268,-40,10],[-272,-130,5]], wet: [[11.8,14.6,10,'soup']], roll: [[2.2,4.5,74]], ramps: [], can: [[6.9,9]], tun: [[15.6,17.2]] },
  // round and round the tower, then a corkscrew off the top
  skycitadel: { scale: 1.2, pts: [[-160,-92,20],[-40,-92,20],...ring(130,0,92,-90,810,22,96,28),[40,92,96],[-60,92,94],[-160,100,88],[-260,90,76],[-325,20,60],[-310,-70,42],[-250,-98,27]], roll: [[30.5,32.9,360]], open: [[33.2,34]], ramps: [[34.3,0]] },
  // a bolt of lightning, island to island
  cloudreach: { rise: 1.25, hump: [[.8,2.6,8]], scale: 1.26, pts: [[-250,-152,30],[-130,-168,34],[0,-152,46],[120,-172,60],[232,-140,74],[262,-50,84],[180,-8,90],[70,-38,90],[-25,10,80],[40,88,66],[150,88,58],[245,138,50],[195,222,40],[60,216,46],[-60,172,60],[-150,92,62],[-222,0,48],[-302,-50,36],[-312,-120,31]], ramps: [[6.5,1],[12.7,1],[15,1]], open: [[5.6,6.2]], roll: [[3.1,5.4,58]], can: [[9.2,11.2]] },
  // a five pointed star stamped into the dust
  moon: { rise: 1.4, scale: 1.1, off: 6, pts: loopOf(30, t => { t += .63; const r = 205 + 52 * Math.cos(5 * t); return [Math.cos(t) * r, Math.sin(t) * r, 16 + 12 * Math.sin(5 * t + 1)]; }), roll: [[8,11.6,360],[19,22,64]], ramps: [[15,1],[26.4,0]], tun: [[22.8,25.2]] },
  // everything at once
  worldsend: { hump: [[.7,2.6,8]], scale: 1.2, pts: [[-240,-195,22],[-110,-202,22],[20,-192,24],[140,-212,34],[252,-160,46],[275,-50,50],[192,10,48],[80,-5,42],[-20,-52,32],[-110,-92,20],[-185,-40,6],[-155,50,3],[-60,92,3],[50,80,3],[142,112,8],[222,172,22],[160,252,36],[30,262,50],[-90,232,60],[-195,178,60],[-285,92,50],[-318,-30,38],[-312,-135,26]], wet: [[10.4,13.6,10,'lava']], roll: [[3.1,5.6,76],[17.1,18.9,360],[19.2,21.4,56]], ramps: [[15.4,0]], can: [[6.4,8.9]], tun: [[13.8,15]] },
  // from the turnip fields up to the castle, up the stairs inside, past the throne and out through the chapel window
  peasant: { scale: 1.2, pts: [[-230,-160,3],[-110,-175,3],[10,-165,4],[120,-180,4],[230,-150,6],[285,-60,8],[255,40,12],[180,85,18],[100,95,24],[30,110,30],[-30,100,38],[-80,70,46],[-110,25,52],[-150,-5,54],[-210,15,34],[-270,-20,18],[-290,-90,8]], hump: [[1.2,3.2,5]], tun: [[7.7,12.6,'castle']], ramps: [[13.1,1]] },
  // round the maypole, through the market and over the rooftops
  fairday: { scale: 1.2, off: 6, pts: [[-200,-150,3],[-80,-160,3],[40,-150,3],[150,-165,4],[240,-110,6],[250,-10,10],[190,50,14],[100,40,10],[30,80,5],[60,170,5],[150,210,8],[60,270,12],[-60,250,10],[-120,170,6],[-80,90,4],[-150,30,5],[-250,40,8],[-290,-50,6],[-270,-130,4]], hump: [[11.5,13,6]], ramps: [[3.5,0]], roll: [[5,7,40]] },
  // down through the goblin camps to the giants' hall, a lava ford, and the old cells
  deepdark: { scale: 1.24, off: 6, pts: [[-250,-170,34],[-130,-185,30],[-10,-170,24],[100,-185,18],[205,-145,12],[250,-55,6],[220,35,3],[140,65,3],[50,45,3],[-20,95,5],[20,180,9],[120,215,14],[200,180,20],[175,100,26],[90,120,30],[0,215,34],[-110,230,36],[-200,160,38],[-250,70,38],[-285,-40,36]], wet: [[7.2,8.7,5,'lava']], tun: [[17.2,19.2,'dungeon']], ramps: [[3,0]] },
  // through the portal to the jungle, off the cliff, and into the mouth of the king of lizards
  timeslip: { rise: 1.2, scale: 1.2, pts: [[-220,-170,4],[-100,-182,4],[20,-170,6],[140,-188,12],[245,-140,18],[285,-40,14],[245,55,8],[160,95,4],[70,70,4],[0,120,6],[35,205,12],[-60,250,18],[-170,225,20],[-235,150,16],[-270,60,10],[-285,-40,6],[-265,-120,4]], roll: [[3.6,5.4,40]], ramps: [[10.6,1]], tun: [[13.3,15.7,'stomach']] },
};
for (const t of TRACKS) Object.assign(t, MAPS[t.id]);

const STEP = 2;
function angd(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
const ease01 = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function buildPath(T, mirror) {
  const S = (T.scale || 1.12) * 1.1, P = T.pts.map(p => [p[0] * S * (mirror ? -1 : 1), p[2] > 3 ? 3 + (p[2] - 3) * (T.rise || 1) : p[2], p[1] * S]), n = P.length;
  let d = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t;
      d.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3))); }
  }
  const resample = d => { let L = 0; const cum = [0];
    for (let i = 0; i < d.length; i++) { const a = d[i], b = d[(i + 1) % d.length]; L += Math.hypot(b[0] - a[0], b[2] - a[2]); cum.push(L); }
    const N = Math.round(L / STEP), o = []; let j = 0;
    for (let i = 0; i < N; i++) { const s = i * L / N; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = d[j], b = d[(j + 1) % d.length]; o.push(a.map((x, k) => x + (b[k] - x) * f)); }
    return o; };
  d = resample(d);
  for (let it = 0; it < 60; it++) d = d.map((p, i) => { const a = d[(i + d.length - 1) % d.length], b = d[(i + 1) % d.length]; return p.map((x, k) => x * .5 + (a[k] + b[k]) * .25); });
  d = resample(d);
  const N = d.length, A = () => new Float32Array(N), r = { N, px: A(), py: A(), pz: A(), tx: A(), tz: A(), rx: A(), rz: A(), th: A(), curv: A(), slope: A(), hw: T.hw, edge: T.hw + T.off, open: new Uint8Array(N), roll: A(), lift: A(), lvl: A().fill(-1e6), deep: A(), bridge: new Uint8Array(N), pools: [], rolls: [], gap: new Uint8Array(N), lip: new Uint8Array(N), tun: new Uint8Array(N), tunD: A(), sink: A(), cans: [], tuns: [] };
  for (let i = 0; i < N; i++) { r.px[i] = d[i][0]; r.py[i] = d[i][1]; r.pz[i] = d[i][2]; }
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, x = r.px[b] - r.px[a], z = r.pz[b] - r.pz[a], l = Math.hypot(x, z);
    r.tx[i] = x / l; r.tz[i] = z / l; r.rx[i] = -z / l; r.rz[i] = x / l; r.th[i] = Math.atan2(x, z); }
  for (let i = 0; i < N; i++) r.curv[i] = -angd(r.th[(i + N - 2) % N], r.th[(i + 2) % N]) / (4 * STEP); // + = bends right
  // where each point of the drawing ended up along the road
  const at = [0]; for (let k = 1, from = 0; k < n; k++) { let b = 1e9, bi = from; for (let i = from; i < Math.min(N, from + N * .3); i++) { const q = Math.hypot(r.px[i] - P[k][0], r.pz[i] - P[k][2]); if (q < b - 1e-6) { b = q; bi = i; } } at.push(from = bi); } at.push(N);
  const pt = r.pt = u => { const k = Math.floor(u); return Math.round(at[k] + (at[k + 1] - at[k]) * (u - k)) % N; }, span = (a, b, f) => { const i = pt(a), L = (pt(b) - i + N) % N; for (let k = 0; k <= L; k++) f((i + k) % N, k, L); };
  for (const [a, b, h, wl = 88] of T.hump || []) span(a, b, (i, k, L) => { const c = Math.max(1, Math.round(L * STEP / wl)); r.py[i] += h * Math.sin(Math.PI * c * k / L) ** 2; });
  // dives
  for (const [a, b, depth, kind] of T.wet || []) {
    const i0 = pt(a), i1 = pt(b), lvl = T.sea ? T.seaY : Math.min(r.py[i0], r.py[i1]) - 1.8; r.pools.push({ a: i0, b: i1, lvl, kind, depth });
    span(a, b, (i, k, L) => { const e = Math.min(46, L * .4), w = ease01(0, e, k) * (1 - ease01(L - e, L, k)); r.py[i] += (lvl - depth - r.py[i]) * w; r.lvl[i] = lvl; r.deep[i] = Math.max(0, lvl - r.py[i]); });
  }
  // underground: the road sinks while the hill stays up
  for (const [a, b, s] of T.tun || []) { const t = { a: pt(a), b: pt(b), s }; t.L = (t.b - t.a + N) % N; r.tuns.push(t); span(a, b, (i, k, L) => { const e = L * .4; r.sink[i] = Math.min(11, L * .1) * ease01(2, e, k) * (1 - ease01(L - e, L - 2, k)); r.py[i] -= r.sink[i]; r.tun[i] = 1; r.tunD[i] = Math.min(1, Math.min(k, L - k) / 9); }); }
  for (let i = 0; i < N; i++) r.slope[i] = (r.py[(i + 1) % N] - r.py[(i + N - 1) % N]) / (2 * STEP);
  // cannons: no road between a and b, only a canyon with water (or worse) at the bottom
  for (const [a, b] of T.can || []) { const A = pt(a), B = pt(b), L = (B - A + N) % N, ya = r.py[A], yb = r.py[B], floor = T.sea ? T.seaY - 10 : Math.max(-46, Math.min(ya, yb) - 50), c = { a: A, b: B, L, ya, yb, h: 20 + L * .13, floor }; r.cans.push(c);
    for (let k = -10; k <= L + 10; k++) { const i = (A + k + N) % N; r.lip[i] = 1; if (k >= 0 && k <= L) r.slope[i] = r.slope[A] + (r.slope[B] - r.slope[A]) * k / L; if (k < 3 || k > L - 3) continue; r.gap[i] = r.open[i] = 1; r.py[i] += (floor - r.py[i]) * ease01(2, 10, k) * (1 - ease01(L - 10, L - 2, k)); if (!T.sea && k > 6 && k < L - 6) r.lvl[i] = floor + 7; } }
  for (const [a, b] of T.open || []) span(a, b, i => { r.open[i] = 1; });
  // every bend leans a little; the marked ones climb the wall. Positive = right side up.
  const E = r.edge; for (let i = 0; i < N; i++) { let c = 0; for (let k = -12; k <= 12; k += 2) c += r.curv[(i + k + N) % N]; const q = Math.min(i, N - i); r.roll[i] = Math.max(-.17, Math.min(.17, -c / 13 * 6.5)) * ease01(34, 62, q) * (1 - Math.min(1, r.deep[i] / 3)); }
  for (const [a, b, deg] of T.roll || []) { let c = 0; span(a, b, i => { c += r.curv[i]; }); const s = c > 0 ? -1 : 1; r.rolls.push({ a: pt(a), b: pt(b), deg }); span(a, b, (i, k, L) => { if (deg >= 360) { r.roll[i] = s * Math.PI * 2 * ease01(0, L, k); return; } const e = Math.min(44, L * .42), w = ease01(0, e, k) * (1 - ease01(L - e, L, k)); r.roll[i] += (s * deg * Math.PI / 180 - r.roll[i]) * w; }); }
  for (const c of r.cans) for (let k = -30; k <= c.L + 30; k++) r.roll[(c.a + k + N) % N] *= 1 - ease01(-30, -12, k) * (1 - ease01(c.L + 12, c.L + 30, k));
  for (const t of r.tuns) { for (let k = -24; k <= t.L + 24; k++) r.roll[(t.a + k + N) % N] *= 1 - ease01(-24, -2, k) * (1 - ease01(t.L + 2, t.L + 24, k)); let m = 1e9; for (let k = 0; k <= t.L; k += 3) { const i = (t.a + k) % N; for (let j = 0; j < N; j += 2) { const q = Math.abs(i - j), f = Math.min(q, N - q); if (f > 60) m = Math.min(m, Math.hypot(r.px[i] - r.px[j], r.pz[i] - r.pz[j])); } } t.w = Math.max(9, Math.min(46, m - 2 * E - 5)); t.near = m; }
  for (let i = 0; i < N; i++) r.lift[i] = E * (Math.sqrt(Math.sin(r.roll[i]) ** 2 + .0016) - .04) + (1 - Math.cos(r.roll[i])) * (Math.abs(r.roll[i]) > 1.6 ? 4 : 0);
  // bridges: wherever the road passes high over itself
  const br = []; for (let i = 0; i < N; i += 2) for (let j = 0; j < N; j += 3) { const q = Math.abs(i - j); if (!r.gap[i] && !r.gap[j] && Math.min(q, N - q) > 24 && r.py[i] - r.py[j] > 9 && Math.hypot(r.px[i] - r.px[j], r.pz[i] - r.pz[j]) < E + 8) { br.push(i); break; } }
  for (const i of br) for (let k = -9; k <= 9; k++) r.bridge[(i + k + N) % N] = 1;
  layout(T, r, mirror); return r;
}
// Puts chests, runes, ramps and obstacles where there is room for them.
function layout(T, P, mirror) {
  const N = P.N, far = (a, b) => { const q = Math.abs(a - b) % N; return Math.min(q, N - q); }, ahead = (a, b) => (b - a + N) % N, any = (i, a, b, f) => { for (let k = a; k <= b; k += 2) if (f((i + k + N) % N)) return true; return false; };
  P.ramps = (T.ramps || []).map(([u, g]) => [P.pt(u), g]); const inJump = (i, b, c) => P.ramps.some(([r]) => ahead(r, i) < c || ahead(i, r) < b), used = [];
  const find = (t, ok, gap, w = .09) => { const c = Math.floor(t * N); for (let k = 0; k < w * N; k++) for (const s of [1, -1]) { const i = (c + s * k + N) % N; if (far(i, 0) > 34 && ok(i) && used.every(([j, g]) => far(i, j) > Math.max(g, gap))) { used.push([i, gap]); return i; } } return -1; };
  const calm = P.calm = i => !any(i, -10, 10, j => Math.abs(P.roll[j]) > .3 || P.deep[j] > 2 || P.open[j] || P.tun[j] || Math.abs(P.slope[j]) > .33) && !any(i, -16, 16, j => P.gap[j]) && !inJump(i, 18, 46);
  const many = (list, f) => list.map(f).filter(i => i >= 0);
  P.haz = many(T.haz[1], t => find(t, calm, 17)); P.second = many([.16, .47, .78], t => find(t, calm, 17, .12)).slice(0, 2);
  P.boxes = many([.1, .31, .54, .78], t => find(t, i => !inJump(i, 8, 46) && !P.open[i] && !any(i, -14, 12, j => P.gap[j]), 11));
  P.pads = many([.2, .66], t => find(t, i => !inJump(i, 4, 46) && !P.open[i] && !any(i, -14, 12, j => P.gap[j]) && Math.abs(P.curv[i]) < .012, 9)).map((i, k) => [i, [0, mirror ? -.3 : .3][k]]);
}
